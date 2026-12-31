import { getDecorCatalogItem, getHatCatalogItem, HAT_CATALOG } from "../config/CosmeticCatalog";
import { getCabVisualSpec, getCompanionVisualSpec } from "../data/visualCatalog";
import { BigNumber } from "../models/BigNumber";
import {
  ALL_CABS,
  ALL_COMPANIONS,
  ALL_DECOR,
  ALL_HATS,
  ALL_SNACKS,
  ALL_SPECIES,
  createStarterAchievements,
  pickRandomSublevelName,
  SEEK_EVENT_THEMES,
  type AchievementData,
  type CabId,
  type CommercialCategory,
  type CompanionId,
  type DecorId,
  type DecorSlot,
  type FloorData,
  type HatId,
  type NeighborData,
  type PocketItemId,
  type ProblemBubbleData,
  type RooftopPropId,
  type SaveState,
  type SeasonId,
  type SeekEventTheme,
  type SnackId,
  type SouvenirStamp,
  type SpeciesId,
  type SubLevelId,
  type TouristGuestPayload,
  type TowerTalkPost,
  type UserSettings,
} from "../models/GameTypes";
import { AudioManager } from "./AudioManager";
import { detectBrowserLanguage, I18n } from "./I18n";
import { SaveManager, SCHEMA_VERSION } from "./SaveManager";
import { SkyWeatherSystem } from "./SkyWeatherSystem";
import {
  applySnackFeeding,
  computeCompatibility,
  createEmptySnackPantry,
  generateTasteProfile,
  getSnackCatalogItem,
  grantNextPocketItem,
  HAPPINESS_MAX_LEVEL,
  HAPPINESS_MILESTONE_LEVELS,
  pickPersonality,
  xpForNextHappinessLevel,
  type FeedSnackOutcome,
} from "./SocialSystem";
import {
  getLocalDateStr,
  getNextSubLevelSpec,
  getRooftopPropSpec,
  HOTSPRING_HARMONY_DURATION_MS,
} from "./SubLevelSystem";
import {
  getFloorSalesMultiplier,
  getFloorStockValueMultiplier,
} from "./SynergySystem";

export const MAX_TOWERTALK_POSTS = 50;
export const MAX_APARTMENT_RESIDENTS = 4;

export type GameEventMap = {
  stateChanged: SaveState;
  coinsChanged: BigNumber;
  crystalsChanged: number;
  floorAdded: FloorData;
  floorCompleted: FloorData;
  neighborEvicted: { neighborId: string; name: string };
  neighborFed: FeedSnackOutcome;
  towerTalkAdded: TowerTalkPost;
  achievementUnlocked: AchievementData;
  settingsChanged: UserSettings;
  saveReset: SaveState;
};

type EventKey = keyof GameEventMap;
type EventListener<K extends EventKey> = (payload: GameEventMap[K]) => void;

export function createStarterState(): SaveState {
  const now = Date.now();
  const starterNeighbors: NeighborData[] = [];

  // Fresh-start tower: Arrivals Lobby (0) plus starter basement (-1) so downward Sub-Levels
  // connect cleanly without a gap. No pre-built Residential or Commercial floors!
  const floors: FloorData[] = [
    {
      id: "floor_cargo_bay",
      floorIndex: -1,
      type: "cargo_bay",
      name: pickRandomSublevelName(),
      spriteKey: "floor_cargo_bay",
      residentIds: [],
      workerIds: [null, null, null],
      decor: { wall: null, floor: null, accent: null },
      stockTiers: [],
      constructionRemainingSec: 0,
      constructionTotalSec: 0,
      hasManager: false,
      autoStockEnabled: false,
      level: 1,
      coupleBonusActive: false,
    },
    {
      id: "floor_arrivals",
      floorIndex: 0,
      type: "lobby",
      name: "ARRIVALS",
      spriteKey: "floor_lobby",
      residentIds: [],
      workerIds: [null, null, null],
      decor: { wall: null, floor: null, accent: null },
      stockTiers: [],
      constructionRemainingSec: 0,
      constructionTotalSec: 0,
      hasManager: false,
      autoStockEnabled: false,
      level: 1,
      coupleBonusActive: false,
    },
  ];

  const welcomePost: TowerTalkPost = {
    id: "post_welcome",
    authorName: "Mayor Cat",
    authorSpecies: "mayor_cat",
    textKey: "towertalk.welcome",
    timestampMs: now,
    read: false,
    floorIndex: 0,
  };

  return {
    schemaVersion: SCHEMA_VERSION,
    savedAtMs: now,
    coins: BigNumber.fromNumber(3000).toJSON(),
    crystals: 15,
    totalCoinsEarned: BigNumber.fromNumber(3000).toJSON(),
    elevatorSpeedLevel: 1,
    elevatorDeliveries: 0,
    minigamesCompleted: 0,
    vipsDelivered: 0,
    tutorialStep: 0,
    tutorialCompleted: false,
    unlockedHats: ["none", "hat_leaf"],
    unlockedDecor: ["poster_retro"],
    floors,
    neighbors: starterNeighbors,
    settings: {
      bgmVolume: 0.55,
      sfxVolume: 0.7,
      language: detectBrowserLanguage(),
      hapticsEnabled: true,
      reducedMotion: false,
      batterySaver30Fps: false,
      largeModalText: false,
      newsFlashEnabled: true,
    },
    missions: [
      {
        id: "mission_starter_1",
        titleKey: "mission.starter.title",
        descKey: "mission.starter.desc",
        params: { count: 1 },
        targetType: "deliver_passenger",
        targetCount: 1,
        progress: 0,
        rewardCoins: 300,
        rewardCrystals: 2,
        completed: false,
        claimed: false,
      },
    ],
    achievements: createStarterAchievements(),
    dailyLogin: {
      lastClaimDateStr: null,
      streakDay: 1,
    },
    seekBounty: {
      active: false,
      targetNeighborId: null,
      rewardCrystals: 1,
      expiresAtMs: 0,
    },
    towerTalk: [welcomePost],
    unreadTowerTalkCount: 1,
    snackPantry: createEmptySnackPantry(),
    rooftop: { unlockedProps: [] },
    subLevels: {
      unlockedSubLevels: [],
      vaultLastClaimDateStr: null,
      hotSpringHarmonyUntilMs: 0,
    },
    unlockedCompanions: [],
    unlockedCabs: ["cab_default"],
    equippedCabId: "cab_default",
    seenTips: [],
    souvenirStamps: [],
    towerName: "HAPPY HIGH-RISE",
  };
}

/**
 * Central singleton game state store + typed EventBus.
 * Every `on()` subscription strictly returns an `unsubscribe()` function.
 */
export class GameManager {
  private static instance: GameManager | null = null;

  private state: SaveState;
  private readonly initialSavedAtMs: number;
  public readonly saveManager: SaveManager;
  private readonly listeners = new Map<EventKey, Set<EventListener<never>>>();
  private tutorialReplaying = false;
  private tutorialReplayStep = 0;
  private tutorialSubOrVipTried = false;

  private constructor() {
    this.saveManager = new SaveManager(
      createStarterState,
      () => this.state,
      (next) => {
        this.state = next;
        this.syncSideEffects();
        this.emit("saveReset", this.state);
        this.emit("stateChanged", this.state);
      },
    );
    this.state = this.saveManager.load();
    this.initialSavedAtMs = this.state.savedAtMs;
    this.syncSideEffects();
  }

  /** Timestamp saved on disk when the app booted, before auto-save updates savedAtMs. */
  public getInitialSavedAtMs(): number {
    return this.initialSavedAtMs;
  }

  public static getInstance(): GameManager {
    if (!GameManager.instance) {
      GameManager.instance = new GameManager();
    }
    return GameManager.instance;
  }

  private syncSideEffects(): void {
    I18n.setLanguage(this.state.settings.language, false);
    const audio = AudioManager.getInstance();
    audio.setBgmVolume(this.state.settings.bgmVolume);
    audio.setSfxVolume(this.state.settings.sfxVolume);
    audio.setHapticsEnabled(this.state.settings.hapticsEnabled);
    if (this.state.settings.radioStation) {
      void audio.setRadioStation(this.state.settings.radioStation);
    }
    const sky = SkyWeatherSystem.getInstance();
    sky.setSeasonOverride(this.state.settings.seasonPreview ?? null);
    if (typeof document !== "undefined") {
      document.body.classList.toggle("large-text", this.state.settings.largeModalText);
    }
  }

  /**
   * Subscribe to a GameManager EventBus event. ALWAYS returns unsubscribe().
   */
  public on<K extends EventKey>(event: K, listener: EventListener<K>): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    set.add(listener as EventListener<never>);
    return () => {
      set?.delete(listener as EventListener<never>);
    };
  }

  private emit<K extends EventKey>(event: K, payload: GameEventMap[K]): void {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const listener of set) {
      (listener as EventListener<K>)(payload);
    }
  }

  public getState(): SaveState {
    return this.state;
  }

  public getCoins(): BigNumber {
    return BigNumber.fromJSON(this.state.coins);
  }

  public getCrystals(): number {
    return this.state.crystals;
  }

  public getBuiltFloorCount(): number {
    return this.state.floors.filter((f) => f.floorIndex >= 1).length;
  }

  public getMinFloorIndex(): number {
    return Math.min(...this.state.floors.map((f) => f.floorIndex));
  }

  public getMaxFloorIndex(): number {
    return Math.max(...this.state.floors.map((f) => f.floorIndex));
  }

  public getFloor(floorIndex: number): FloorData | undefined {
    return this.state.floors.find((f) => f.floorIndex === floorIndex);
  }

  public getNeighbor(neighborId: string): NeighborData | undefined {
    return this.state.neighbors.find((n) => n.id === neighborId);
  }

  public addCoins(amount: BigNumber | number): BigNumber {
    const delta = amount instanceof BigNumber ? amount : BigNumber.fromNumber(amount);
    const nextCoins = this.getCoins().add(delta);
    const nextTotal = BigNumber.fromJSON(this.state.totalCoinsEarned).add(delta);
    this.state.coins = nextCoins.toJSON();
    this.state.totalCoinsEarned = nextTotal.toJSON();
    this.checkAchievements();
    this.emit("coinsChanged", nextCoins);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return nextCoins;
  }

  public spendCoins(amount: BigNumber | number): boolean {
    const cost = amount instanceof BigNumber ? amount : BigNumber.fromNumber(amount);
    const current = this.getCoins();
    if (!current.gte(cost)) return false;
    const next = current.subtract(cost);
    this.state.coins = next.toJSON();
    this.emit("coinsChanged", next);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public addCrystals(amount: number): number {
    const delta = Math.max(0, Math.floor(amount));
    this.state.crystals += delta;
    this.emit("crystalsChanged", this.state.crystals);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return this.state.crystals;
  }

  public spendCrystals(amount: number): boolean {
    const cost = Math.max(0, Math.floor(amount));
    if (this.state.crystals < cost) return false;
    this.state.crystals -= cost;
    this.emit("crystalsChanged", this.state.crystals);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public updateSettings(patch: Partial<UserSettings>): void {
    this.state.settings = { ...this.state.settings, ...patch };
    if (patch.language) {
      I18n.setLanguage(patch.language, true);
    }
    this.syncSideEffects();
    this.emit("settingsChanged", this.state.settings);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
  }

  /**
   * Atomically evicts a Neighbor:
   * - Removes from home floor residentIds
   * - Clears work floor workerIds slot
   * - Resets partner's relationshipStatus & partnerId
   * - Clears active Seek-and-Find event if targeting this Neighbor
   * - Recalculates coupleBonusActive on affected floors
   */
  public evictNeighbor(neighborId: string): boolean {
    const idx = this.state.neighbors.findIndex((n) => n.id === neighborId);
    if (idx === -1) return false;

    const target = this.state.neighbors[idx];
    this.state.neighbors.splice(idx, 1);

    // 1. Remove from home floor
    const home = this.getFloor(target.homeFloorIndex);
    if (home) {
      home.residentIds = home.residentIds.filter((id) => id !== neighborId);
    }

    // 2. Remove from workplace slot
    if (target.workFloorIndex !== null) {
      const work = this.getFloor(target.workFloorIndex);
      if (work) {
        work.workerIds = work.workerIds.map((id) => (id === neighborId ? null : id));
      }
    }

    // 3. Reset partner relationship cleanly
    if (target.partnerId) {
      const partner = this.getNeighbor(target.partnerId);
      if (partner && partner.partnerId === neighborId) {
        partner.partnerId = null;
        const remaining = home ? home.residentIds.length : 0;
        partner.relationshipStatus = remaining > 1 ? "roommates" : "single";
      }
    }

    // 4. Clear active Seek-and-Find event if targeting moved-out Neighbor
    if (this.state.seekBounty.active && this.state.seekBounty.targetNeighborId === neighborId) {
      this.state.seekBounty.active = false;
      this.state.seekBounty.targetNeighborId = null;
    }

    // 4b. Step 13B: Clear any Problem Bubbles referencing moved-out Neighbor
    for (const remaining of this.state.neighbors) {
      if (remaining.activeProblem?.partnerNeighborId === neighborId) {
        remaining.activeProblem = null;
      }
    }

    // 5. Recompute couple bonuses across commercial floors
    this.recomputeCoupleBonuses();

    // 6. Post farewell update to TowerTalk
    this.addTowerTalkPost({
      id: `post_evict_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      authorName: "Mayor Cat",
      authorSpecies: "mayor_cat",
      textKey: "towertalk.evicted",
      params: { name: target.name },
      timestampMs: Date.now(),
      read: false,
    });

    this.emit("neighborEvicted", { neighborId, name: target.name });
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public recomputeCoupleBonuses(): void {
    for (const floor of this.state.floors) {
      if (floor.type === "cargo_bay" || floor.type === "lobby" || floor.type === "residential") {
        floor.coupleBonusActive = false;
        continue;
      }
      const assigned = floor.workerIds.filter((id): id is string => id !== null);
      let hasCouple = false;
      for (const id of assigned) {
        const n = this.getNeighbor(id);
        if (n && n.relationshipStatus === "couple" && n.partnerId && assigned.includes(n.partnerId)) {
          hasCouple = true;
          break;
        }
      }
      floor.coupleBonusActive = hasCouple;
    }
  }

  /**
   * Prepends a TowerTalk post and enforces the strict 50-post cap.
   */
  public addTowerTalkPost(post: TowerTalkPost): void {
    this.state.towerTalk.unshift(post);
    if (this.state.towerTalk.length > MAX_TOWERTALK_POSTS) {
      this.state.towerTalk.length = MAX_TOWERTALK_POSTS;
    }
    this.state.unreadTowerTalkCount = this.state.towerTalk.filter((p) => !p.read).length;
    this.emit("towerTalkAdded", post);
    this.emit("stateChanged", this.state);
  }

  /**
   * Calculates passive Coin earnings per second across all built & stocked commercial floors.
   */
  public getPassiveRatePerSec(): BigNumber {
    let total = BigNumber.zero();
    for (const floor of this.state.floors) {
      if (
        floor.type === "cargo_bay" ||
        floor.type === "lobby" ||
        floor.type === "residential" ||
        floor.constructionRemainingSec > 0
      ) {
        continue;
      }
      const cat = floor.type as CommercialCategory;
      let floorRate = 0;

      for (const tier of floor.stockTiers) {
        if (tier.currentQuantity <= 0) continue;
        const slotIdx = tier.tier - 1;
        const workerId = floor.workerIds[slotIdx];
        const worker = workerId ? this.getNeighbor(workerId) : undefined;
        // Tier generates sales once stocked & staffed (or if auto-managed)
        if (!worker && !floor.hasManager) continue;

        const skillFactor = worker ? 1 + (worker.skills[cat] ?? 0) * 0.05 : 1.0;
        const dreamFactor = worker && worker.dreamJobActive ? 3.0 : 1.0;
        const favoriteFactor = worker ? 1 + (worker.favoriteWorkBonus ?? 0) : 1.0;
        const harmonyFactor = worker && worker.harmonyBoostUntilMs > Date.now() ? 1.2 : 1.0;
        const baseUnitsPerSec = 0.25 * (1 + (floor.level - 1) * 0.2);
        floorRate +=
          baseUnitsPerSec *
          tier.unitValue *
          tier.qualityMultiplier *
          skillFactor *
          dreamFactor *
          favoriteFactor *
          harmonyFactor;
      }

      if (floor.coupleBonusActive) {
        floorRate *= 1.25;
      }
      if (cat === "food") {
        floorRate *= SkyWeatherSystem.getInstance().getFoodSalesMultiplier();
      }
      floorRate *= getFloorSalesMultiplier(this.state.floors, floor.floorIndex);
      floorRate *= getFloorStockValueMultiplier(this.state.floors, floor.floorIndex);
      floorRate *= this.getWorldSalesMultiplier();
      if (floorRate > 0) {
        total = total.add(BigNumber.fromNumber(floorRate));
      }
    }
    return total;
  }

  /**
   * Reduces active construction timer on `floorIndex` (default -60s = "-1 MIN!").
   * Returns actual seconds reduced.
   */
  public applyElevatorTimerReduction(floorIndex: number, seconds = 60): number {
    const floor = this.getFloor(floorIndex);
    if (!floor || floor.constructionRemainingSec <= 0) return 0;

    const before = floor.constructionRemainingSec;
    floor.constructionRemainingSec = Math.max(0, floor.constructionRemainingSec - Math.max(0, seconds));
    const reduced = before - floor.constructionRemainingSec;

    if (floor.constructionRemainingSec === 0) {
      this.addTowerTalkPost({
        id: `post_built_${floor.floorIndex}_${Date.now()}`,
        authorName: "Mayor Cat",
        authorSpecies: "mayor_cat",
        textKey: "towertalk.floor_built",
        params: { floor: floor.name },
        timestampMs: Date.now(),
        read: false,
        floorIndex: floor.floorIndex,
      });
      this.emit("floorCompleted", floor);
    }

    this.checkAchievements();
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return reduced;
  }

  /**
   * Evaluates all achievements against current state and returns newly unlocked items.
   */
  public checkAchievements(): AchievementData[] {
    const newlyUnlocked: AchievementData[] = [];
    const builtFloors = this.getBuiltFloorCount();
    const neighborsCount = this.state.neighbors.length;
    const dreamJobCount = this.state.neighbors.filter((n) => n.dreamJobActive).length;
    const totalCoinsNum = BigNumber.fromJSON(this.state.totalCoinsEarned).toNumber();

    for (const ach of this.state.achievements) {
      switch (ach.id) {
        case "ach_first_ride":
          ach.progress = Math.min(ach.target, this.state.elevatorDeliveries);
          break;
        case "ach_elevator_10":
          ach.progress = Math.min(ach.target, this.state.elevatorDeliveries);
          break;
        case "ach_tower_5":
          ach.progress = Math.min(ach.target, builtFloors);
          break;
        case "ach_neighbors_6":
          ach.progress = Math.min(ach.target, neighborsCount);
          break;
        case "ach_minigame_5":
          ach.progress = Math.min(ach.target, this.state.minigamesCompleted);
          break;
        case "ach_dream_job":
          ach.progress = Math.min(ach.target, dreamJobCount);
          break;
        case "ach_vip_3":
          ach.progress = Math.min(ach.target, this.state.vipsDelivered);
          break;
        case "ach_coins_10k":
          ach.progress = Math.min(ach.target, Math.floor(totalCoinsNum));
          break;
      }

      if (!ach.unlocked && ach.progress >= ach.target) {
        ach.unlocked = true;
        newlyUnlocked.push(ach);
        this.emit("achievementUnlocked", ach);
      }
    }
    return newlyUnlocked;
  }

  /**
   * Purchases and constructs a new floor at `getMaxFloorIndex() + 1`.
   * Spends `BigNumber.floorCost(builtFloorCount)` Coins and starts scaffolding timer.
   */
  public buildFloor(category: "residential" | CommercialCategory): FloorData | null {
    const builtCount = this.getBuiltFloorCount();
    const cost = BigNumber.floorCost(builtCount);
    if (!this.spendCoins(cost)) {
      return null;
    }

    const nextIndex = this.getMaxFloorIndex() + 1;
    const isTutorialStarterBuild =
      !this.state.tutorialCompleted && this.state.tutorialStep <= 2 && builtCount <= 1;
    const totalSec = isTutorialStarterBuild ? 0 : BigNumber.constructionSeconds(builtCount);

    let name: string;
    let floorId = `floor_${category}_${nextIndex}_${Date.now()}`;
    let spriteKey: string;
    let stockTiers: FloorData["stockTiers"] = [];

    if (category === "residential") {
      const aptCount = this.state.floors.filter((f) => f.type === "residential").length;
      const aptNames = ["COZY PAW APTS", "SUNBEAM LOFTS", "CLOVER SUITES", "HONEYCOMB APTS", "MAPLE TERRACE"];
      name = aptNames[aptCount % aptNames.length];
      spriteKey = aptCount % 2 === 0 ? "floor_apt_wood" : "floor_apt_pastel";
    } else {
      const presets: Record<
        CommercialCategory,
        { names: string[]; sprite: string; tiers: [string, string, string] }
      > = {
        food: {
          names: ["WHISKER CAFE", "MATCHA BAKERY", "BERRY BISTRO", "HONEY TEA HOUSE"],
          sprite: "floor_food",
          tiers: ["Latte & Croissant", "Berry Tart", "Matcha Cake"],
        },
        service: {
          names: ["PAW LAUNDROMAT", "BUBBLE TAILOR", "CLOUD CLEANERS", "BUTTON REPAIR"],
          sprite: "floor_service",
          tiers: ["Warm Wash", "Fluff Fold", "Tailor Stitch"],
        },
        recreation: {
          names: ["KOI SPA", "BAMBOO SAUNA", "LOTUS YOGA", "SUNNY TERRACE"],
          sprite: "floor_recreation",
          tiers: ["Cedar Soak", "Bamboo Tea", "Lotus Towel"],
        },
        retail: {
          names: ["ACORN BOOKS", "BUTTON BOUTIQUE", "CLOVER FLORIST", "TINY POTTERY"],
          sprite: "floor_retail",
          tiers: ["Cozy Zine", "Hardcover Tale", "Plush Bookmark"],
        },
        entertainment: {
          names: ["NEON ARCADE", "VINYL LOUNGE", "STAR CINEMA", "PLUSH BOWLING"],
          sprite: "floor_entertainment",
          tiers: ["Pinball Token", "Claw Plush", "Vinyl Jam"],
        },
      };
      const catCount = this.state.floors.filter((f) => f.type === category).length;
      const preset = presets[category];
      const baseName = preset.names[catCount % preset.names.length];
      name =
        catCount < preset.names.length
          ? baseName
          : `${baseName} ${Math.floor(catCount / preset.names.length) + 1}`;
      const canonicalId = `floor_${baseName.toLowerCase().replace(/\s+/g, "_")}`;
      if (!this.state.floors.some((f) => f.id === canonicalId)) {
        floorId = canonicalId;
      }
      spriteKey = preset.sprite;
      const mult = 1 + builtCount * 0.12;
      const foodCapMult = category === "food" ? this.getRooftopFoodCapMultiplier() : 1.0;
      stockTiers = [1, 2, 3].map((t) => ({
        tier: t as 1 | 2 | 3,
        name: preset.tiers[t - 1],
        restockCost: Math.round((t === 1 ? 45 : t === 2 ? 110 : 240) * mult),
        unitValue: Math.round((t === 1 ? 2 : t === 2 ? 4 : 7) * mult),
        maxQuantity: Math.round((t === 1 ? 120 : t === 2 ? 180 : 240) * foodCapMult),
        currentQuantity: 0,
        restockDurationSec: t === 1 ? 12 : t === 2 ? 25 : 45,
        restockRemainingSec: 0,
        restocking: false,
        qualityMultiplier: 1.0,
      }));
    }

    const newFloor: FloorData = {
      id: floorId,
      floorIndex: nextIndex,
      type: category,
      name,
      spriteKey,
      residentIds: [],
      workerIds: [null, null, null],
      decor: { wall: null, floor: null, accent: null },
      stockTiers,
      constructionRemainingSec: totalSec,
      constructionTotalSec: totalSec,
      hasManager: false,
      autoStockEnabled: false,
      level: 1,
      coupleBonusActive: false,
    };

    this.state.floors.push(newFloor);
    this.checkAchievements();
    this.evaluateTutorialProgress();
    this.emit("floorAdded", newFloor);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return newFloor;
  }

  /**
   * Records a completed elevator delivery, awards scaling Coin tip,
   * advances matching deliver_passenger missions, and checks achievements.
   */
  public recordElevatorDelivery(isVip: boolean, tipCoins: number): void {
    this.state.elevatorDeliveries += 1;
    if (isVip) {
      this.state.vipsDelivered += 1;
    }

    for (const m of this.state.missions) {
      if (!m.completed && m.targetType === "deliver_passenger") {
        m.progress = Math.min(m.targetCount, m.progress + 1);
        if (m.progress >= m.targetCount) {
          m.completed = true;
        }
      }
    }

    this.addCoins(tipCoins);
    this.checkAchievements();
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
  }

  /**
   * Moves a non-VIP passenger into the preferred or first open built apartment
   * (capacity 4 Neighbors per residential floor, supporting 0, 1, or up to 2 Couples).
   * Returns the new Neighbor or null if full.
   */
  public moveInNewNeighbor(
    species: SpeciesId,
    hatId: HatId,
    preferredFloorIndex?: number,
  ): NeighborData | null {
    const openApts = this.state.floors.filter(
      (f) =>
        f.type === "residential" &&
        f.constructionRemainingSec <= 0 &&
        f.residentIds.length < MAX_APARTMENT_RESIDENTS,
    );
    if (openApts.length === 0) return null;

    const targetApt =
      openApts.find((f) => f.floorIndex === preferredFloorIndex) ?? openApts[0];

    const names = [
      "Mochi", "Peanut", "Clover", "Maple", "Yuzu", "Pebble",
      "Matcha", "Waffle", "Pippin", "Taro", "Cinnamon", "Nutmeg",
      "Sprout", "Boba", "Pudding", "Hazel", "Acorn", "Daisy",
    ];
    const usedNames = new Set(this.state.neighbors.map((n) => n.name));
    const availableName =
      names.find((nm) => !usedNames.has(nm)) ??
      `${names[Math.floor(Math.random() * names.length)]} ${this.state.neighbors.length + 1}`;

    const commercialFloors = this.state.floors.filter(
      (f) => f.type !== "cargo_bay" && f.type !== "lobby" && f.type !== "residential",
    );
    const dreamFloorId =
      commercialFloors.length > 0
        ? commercialFloors[Math.floor(Math.random() * commercialFloors.length)].id
        : "floor_whisker_cafe";

    const randSkill = () => 3 + Math.floor(Math.random() * 7);
    const existingResidents = targetApt.residentIds
      .map((id) => this.getNeighbor(id))
      .filter((n): n is NeighborData => Boolean(n));

    // Count existing Couple pairs inside this 4-person apartment (max 2 Couples per apt)
    const existingCoupleIds = new Set<string>();
    let existingCouples = 0;
    for (const r of existingResidents) {
      if (existingCoupleIds.has(r.id)) continue;
      if (r.relationshipStatus === "couple" && r.partnerId) {
        const p = this.getNeighbor(r.partnerId);
        if (p && p.relationshipStatus === "couple" && p.partnerId === r.id && targetApt.residentIds.includes(p.id)) {
          existingCoupleIds.add(r.id);
          existingCoupleIds.add(p.id);
          existingCouples += 1;
        }
      }
    }

    // Only uncoupled roommates in this apartment can pair with the new arrival
    const eligiblePartner =
      existingCouples < 2
        ? existingResidents.find((r) => !existingCoupleIds.has(r.id) && r.relationshipStatus !== "couple")
        : undefined;

    let nextStatus: NeighborData["relationshipStatus"] = existingResidents.length === 0 ? "single" : "roommates";
    let partnerId: string | null = null;
    let rolledCouple = false;

    if (eligiblePartner && Math.random() < 0.2) {
      rolledCouple = true;
      nextStatus = "couple";
      partnerId = eligiblePartner.id;
    }

    const newId = `nbr_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const newNeighbor: NeighborData = {
      id: newId,
      name: availableName,
      species: ALL_SPECIES.includes(species) ? species : "cat_orange",
      hatId,
      homeFloorIndex: targetApt.floorIndex,
      workFloorIndex: null,
      workSlotIndex: null,
      dreamJobFloorId: dreamFloorId,
      dreamJobActive: false,
      relationshipStatus: nextStatus,
      partnerId,
      skills: {
        food: randSkill(),
        service: randSkill(),
        recreation: randSkill(),
        retail: randSkill(),
        entertainment: randSkill(),
      },
      personality: pickPersonality(newId),
      tasteProfile: generateTasteProfile(newId),
      happinessLevel: 1,
      happinessXp: 0,
      favoriteWorkBonus: 0,
      pocketItems: [],
      activeProblem: null,
      harmonyBoostUntilMs: 0,
    };

    if (rolledCouple && eligiblePartner) {
      eligiblePartner.relationshipStatus = "couple";
      eligiblePartner.partnerId = newNeighbor.id;
    } else if (existingResidents.length > 0) {
      // Upgrade any solo roommate to "roommates" without touching coupled pairs
      for (const r of existingResidents) {
        if (r.relationshipStatus === "single") {
          r.relationshipStatus = "roommates";
          r.partnerId = null;
        }
      }
    }

    this.state.neighbors.push(newNeighbor);
    targetApt.residentIds.push(newNeighbor.id);
    this.recomputeCoupleBonuses();

    this.addTowerTalkPost({
      id: `post_movein_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      authorName: "Mayor Cat",
      authorSpecies: "mayor_cat",
      textKey: "towertalk.new_neighbor",
      params: { name: newNeighbor.name, floor: targetApt.name },
      timestampMs: Date.now(),
      read: false,
      floorIndex: targetApt.floorIndex,
    });

    if (rolledCouple && eligiblePartner) {
      this.addTowerTalkPost({
        id: `post_couple_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        authorName: "Mayor Cat",
        authorSpecies: "mayor_cat",
        textKey: "towertalk.couple",
        params: { a: eligiblePartner.name, b: newNeighbor.name, floor: targetApt.name },
        timestampMs: Date.now(),
        read: false,
        floorIndex: targetApt.floorIndex,
      });
    }

    this.checkAchievements();
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return newNeighbor;
  }

  /**
   * Renames any built floor (trimmed, uppercase, max 18 chars) and saves immediately.
   */
  public renameFloor(floorIndex: number, rawName: string): boolean {
    const floor = this.getFloor(floorIndex);
    if (!floor || floor.type === "cargo_bay" || floor.type === "lobby") return false;
    const clean = rawName.trim().replace(/\s+/g, " ").slice(0, 18).toUpperCase();
    if (!clean) return false;
    floor.name = clean;
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public unlockHat(hatId: HatId): boolean {
    if (hatId === "none" || this.state.unlockedHats.includes(hatId)) return true;
    const item = getHatCatalogItem(hatId);
    if (!this.spendCoins(item.unlockCostCoins)) return false;
    this.state.unlockedHats.push(hatId);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public equipHat(neighborId: string, hatId: HatId): boolean {
    if (!ALL_HATS.includes(hatId)) return false;
    const neighbor = this.getNeighbor(neighborId);
    if (!neighbor) return false;
    if (hatId !== "none" && !this.state.unlockedHats.includes(hatId)) return false;
    neighbor.hatId = hatId;
    for (const m of this.state.missions) {
      if (!m.completed && m.targetType === "equip_hat") {
        m.progress = Math.min(m.targetCount, m.progress + 1);
        if (m.progress >= m.targetCount) m.completed = true;
      }
    }
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public unlockDecor(decorId: DecorId): boolean {
    if (this.state.unlockedDecor.includes(decorId)) return true;
    const item = getDecorCatalogItem(decorId);
    if (!item) return false;
    if (!this.spendCoins(item.unlockCostCoins)) return false;
    this.state.unlockedDecor.push(decorId);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public setFloorDecor(floorIndex: number, slot: DecorSlot, decorId: DecorId | null): boolean {
    const floor = this.getFloor(floorIndex);
    if (!floor || floor.type !== "residential") return false;
    if (decorId !== null) {
      const item = getDecorCatalogItem(decorId);
      if (!item || item.slot !== slot) return false;
      if (!this.state.unlockedDecor.includes(decorId)) return false;
    }
    floor.decor[slot] = decorId;
    if (decorId !== null) {
      for (const m of this.state.missions) {
        if (!m.completed && m.targetType === "equip_decor") {
          m.progress = Math.min(m.targetCount, m.progress + 1);
          if (m.progress >= m.targetCount) m.completed = true;
        }
      }
    }
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public getDreamJobName(neighbor: NeighborData): string {
    const built = this.state.floors.find((f) => f.id === neighbor.dreamJobFloorId);
    if (built) return built.name;
    const knownPresets: Record<string, string> = {
      floor_whisker_cafe: "WHISKER CAFE",
      floor_paw_laundromat: "PAW LAUNDROMAT",
      floor_koi_spa: "KOI SPA",
      floor_acorn_books: "ACORN BOOKS",
      floor_neon_arcade: "NEON ARCADE",
    };
    return knownPresets[neighbor.dreamJobFloorId] ?? "WHISKER CAFE";
  }

  /** Scaling 1–5 Crystal cost for instant construction finish (HURRY). */
  public static getHurryCrystalCost(remainingSec: number): number {
    if (remainingSec <= 0) return 0;
    return Math.max(1, Math.min(5, Math.ceil(remainingSec / 1800)));
  }

  public isCommercialFloor(floor: FloorData): boolean {
    return floor.type !== "cargo_bay" && floor.type !== "lobby" && floor.type !== "residential";
  }

  public hurryConstruction(floorIndex: number): boolean {
    const floor = this.getFloor(floorIndex);
    if (!floor || floor.constructionRemainingSec <= 0) return false;
    const cost = GameManager.getHurryCrystalCost(floor.constructionRemainingSec);
    if (!this.spendCrystals(cost)) return false;

    floor.constructionRemainingSec = 0;
    this.addTowerTalkPost({
      id: `post_hurry_${floor.floorIndex}_${Date.now()}`,
      authorName: "Mayor Cat",
      authorSpecies: "mayor_cat",
      textKey: "towertalk.floor_built",
      params: { floor: floor.name },
      timestampMs: Date.now(),
      read: false,
      floorIndex: floor.floorIndex,
    });
    this.checkAchievements();
    this.emit("floorCompleted", floor);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public getUnemployedNeighbors(): NeighborData[] {
    return this.state.neighbors.filter((n) => n.workFloorIndex === null);
  }

  public assignWorker(
    floorIndex: number,
    slotIndex: 0 | 1 | 2,
    neighborId: string,
  ): { ok: boolean; dreamBonusAwarded: boolean; giftedPocketItem?: PocketItemId | null } {
    const floor = this.getFloor(floorIndex);
    const neighbor = this.getNeighbor(neighborId);
    if (!floor || !neighbor || !this.isCommercialFloor(floor)) {
      return { ok: false, dreamBonusAwarded: false };
    }

    // Clear previous occupant in this slot
    const prevId = floor.workerIds[slotIndex];
    if (prevId && prevId !== neighborId) {
      const prev = this.getNeighbor(prevId);
      if (prev) {
        prev.workFloorIndex = null;
        prev.workSlotIndex = null;
        prev.dreamJobActive = false;
      }
    }

    // Clear neighbor's old job slot if any
    if (neighbor.workFloorIndex !== null && neighbor.workSlotIndex !== null) {
      const oldFloor = this.getFloor(neighbor.workFloorIndex);
      if (oldFloor) {
        oldFloor.workerIds[neighbor.workSlotIndex] = null;
      }
    }

    floor.workerIds[slotIndex] = neighbor.id;
    neighbor.workFloorIndex = floor.floorIndex;
    neighbor.workSlotIndex = slotIndex;
    neighbor.dreamJobActive = neighbor.dreamJobFloorId === floor.id;

    let dreamBonusAwarded = false;
    let giftedPocketItem: PocketItemId | null = null;
    if (neighbor.dreamJobActive && !neighbor.dreamJobRewarded) {
      neighbor.dreamJobRewarded = true;
      dreamBonusAwarded = true;
      this.state.crystals += 2;
      this.emit("crystalsChanged", this.state.crystals);
      giftedPocketItem = grantNextPocketItem(neighbor);
    }

    for (const m of this.state.missions) {
      if (!m.completed && m.targetType === "hire_worker") {
        m.progress = Math.min(m.targetCount, m.progress + 1);
        if (m.progress >= m.targetCount) m.completed = true;
      }
    }

    this.recomputeCoupleBonuses();
    this.checkAchievements();
    this.evaluateTutorialProgress();
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return { ok: true, dreamBonusAwarded, giftedPocketItem };
  }

  public unassignWorker(floorIndex: number, slotIndex: 0 | 1 | 2): boolean {
    const floor = this.getFloor(floorIndex);
    if (!floor || !this.isCommercialFloor(floor)) return false;
    const workerId = floor.workerIds[slotIndex];
    if (!workerId) return false;

    const worker = this.getNeighbor(workerId);
    if (worker) {
      worker.workFloorIndex = null;
      worker.workSlotIndex = null;
      worker.dreamJobActive = false;
    }
    floor.workerIds[slotIndex] = null;
    this.recomputeCoupleBonuses();
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public isTierUnlocked(floor: FloorData, tierIndex: 0 | 1 | 2): boolean {
    return floor.workerIds[tierIndex] !== null || floor.hasManager;
  }

  public startRestockTier(floorIndex: number, tier: 1 | 2 | 3): boolean {
    const floor = this.getFloor(floorIndex);
    if (!floor || !this.isCommercialFloor(floor) || floor.constructionRemainingSec > 0) {
      return false;
    }
    const idx = (tier - 1) as 0 | 1 | 2;
    const stockTier = floor.stockTiers[idx];
    if (!stockTier || stockTier.currentQuantity > 0 || stockTier.restocking) return false;
    if (!this.isTierUnlocked(floor, idx)) return false;
    if (!this.spendCoins(stockTier.restockCost)) return false;

    stockTier.restocking = true;
    stockTier.restockRemainingSec = stockTier.restockDurationSec;
    this.evaluateTutorialProgress();
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public tickRestockTimers(wholeSec: number): boolean {
    let completedAny = false;
    for (const floor of this.state.floors) {
      if (!this.isCommercialFloor(floor)) continue;
      for (const tier of floor.stockTiers) {
        if (!tier.restocking) continue;
        tier.restockRemainingSec = Math.max(0, tier.restockRemainingSec - wholeSec);
        if (tier.restockRemainingSec <= 0) {
          tier.restocking = false;
          tier.currentQuantity = tier.maxQuantity;
          completedAny = true;
          for (const m of this.state.missions) {
            if (!m.completed && m.targetType === "restock_tier") {
              m.progress = Math.min(m.targetCount, m.progress + 1);
              if (m.progress >= m.targetCount) m.completed = true;
            }
          }
        }
      }
    }
    if (completedAny) {
      this.emit("stateChanged", this.state);
      this.saveManager.saveNow();
    }
    return completedAny;
  }

  public buyFloorManager(floorIndex: number): boolean {
    const floor = this.getFloor(floorIndex);
    if (!floor || !this.isCommercialFloor(floor) || floor.hasManager) return false;
    if (!this.spendCrystals(15)) return false;
    floor.hasManager = true;
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public canUseAutoStock(floor: FloorData): boolean {
    if (!this.isCommercialFloor(floor)) return false;
    if (floor.hasManager) return true;
    const cat = floor.type as CommercialCategory;
    return floor.workerIds.some((id) => {
      if (!id) return false;
      const w = this.getNeighbor(id);
      return Boolean(w && (w.skills[cat] ?? 0) >= 10);
    });
  }

  public toggleAutoStock(floorIndex: number): boolean {
    const floor = this.getFloor(floorIndex);
    if (!floor || !this.isCommercialFloor(floor)) return false;
    if (!floor.autoStockEnabled && !this.canUseAutoStock(floor)) return false;
    floor.autoStockEnabled = !floor.autoStockEnabled;
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public static readonly AUTO_STOCK_INTERVAL_SEC = 10;
  private autoStockAccumSec = 0;

  /**
   * Completes a tactile restocking minigame on `(floorIndex, tier)`:
   * fills stock to maxQuantity, applies earned qualityMultiplier, awards any bonus Crystals,
   * increments minigamesCompleted, advances restock_tier missions, and saves immediately.
   */
  public completeRestockMinigame(
    floorIndex: number,
    tier: 1 | 2 | 3,
    qualityMultiplier: number,
    bonusCrystals = 0,
  ): boolean {
    const floor = this.getFloor(floorIndex);
    if (!floor || !this.isCommercialFloor(floor)) return false;
    const stockTier = floor.stockTiers[tier - 1];
    if (!stockTier) return false;

    stockTier.restocking = false;
    stockTier.restockRemainingSec = 0;
    stockTier.currentQuantity = stockTier.maxQuantity;
    stockTier.qualityMultiplier = Math.max(1.0, qualityMultiplier);

    this.state.minigamesCompleted += 1;
    if (bonusCrystals > 0) {
      this.state.crystals += Math.floor(bonusCrystals);
      this.emit("crystalsChanged", this.state.crystals);
    }

    for (const m of this.state.missions) {
      if (!m.completed && m.targetType === "restock_tier") {
        m.progress = Math.min(m.targetCount, m.progress + 1);
        if (m.progress >= m.targetCount) m.completed = true;
      }
    }

    this.checkAchievements();
    this.evaluateTutorialProgress();
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  /**
   * Advances the 10s Auto-Stock loop across all built commercial floors with autoStockEnabled.
   * Explicitly skips `skipTarget` while the player is actively playing that tier's minigame.
   */
  public tickAutoStock(
    wholeSec: number,
    skipTarget?: { floorIndex: number; tier: number } | null,
  ): Array<{ floorIndex: number; floorName: string; tier: 1 | 2 | 3 }> {
    this.autoStockAccumSec += Math.max(0, wholeSec);
    if (this.autoStockAccumSec < GameManager.AUTO_STOCK_INTERVAL_SEC) {
      return [];
    }
    this.autoStockAccumSec %= GameManager.AUTO_STOCK_INTERVAL_SEC;

    const restocked: Array<{ floorIndex: number; floorName: string; tier: 1 | 2 | 3 }> = [];
    let changed = false;

    for (const floor of this.state.floors) {
      if (
        !this.isCommercialFloor(floor) ||
        floor.constructionRemainingSec > 0 ||
        !floor.autoStockEnabled ||
        !this.canUseAutoStock(floor)
      ) {
        continue;
      }

      for (let i = 0; i < floor.stockTiers.length; i++) {
        const st = floor.stockTiers[i];
        if (!this.isTierUnlocked(floor, i as 0 | 1 | 2)) continue;
        if (st.currentQuantity > 0 || st.restocking) continue;
        if (skipTarget && skipTarget.floorIndex === floor.floorIndex && skipTarget.tier === st.tier) {
          continue;
        }
        const currentCoins = this.getCoins();
        const cost = BigNumber.fromNumber(st.restockCost);
        if (!currentCoins.gte(cost)) continue;

        this.state.coins = currentCoins.subtract(cost).toJSON();
        st.currentQuantity = st.maxQuantity;
        st.qualityMultiplier = 1.0;
        st.restocking = false;
        st.restockRemainingSec = 0;
        changed = true;

        for (const m of this.state.missions) {
          if (!m.completed && m.targetType === "restock_tier") {
            m.progress = Math.min(m.targetCount, m.progress + 1);
            if (m.progress >= m.targetCount) m.completed = true;
          }
        }
        restocked.push({ floorIndex: floor.floorIndex, floorName: floor.name, tier: st.tier });
        break;
      }
    }

    if (changed) {
      this.emit("coinsChanged", this.getCoins());
      this.emit("stateChanged", this.state);
      this.saveManager.saveNow();
    }
    return restocked;
  }

  public getAutoStockAccumSec(): number {
    return this.autoStockAccumSec;
  }

  public processAmbientSale(floorIndex: number): { coinsEarned: number; tier: number } | null {
    const floor = this.getFloor(floorIndex);
    if (!floor || !this.isCommercialFloor(floor) || floor.constructionRemainingSec > 0) {
      return null;
    }
    const cat = floor.type as CommercialCategory;
    const availableTiers = floor.stockTiers.filter((st, idx) => {
      if (st.currentQuantity <= 0) return false;
      return floor.workerIds[idx] !== null || floor.hasManager;
    });
    if (availableTiers.length === 0) return null;

    const chosen = availableTiers[Math.floor(Math.random() * availableTiers.length)];
    chosen.currentQuantity = Math.max(0, chosen.currentQuantity - 1);

    const workerId = floor.workerIds[chosen.tier - 1];
    const worker = workerId ? this.getNeighbor(workerId) : undefined;
    const skillFactor = worker ? 1 + (worker.skills[cat] ?? 0) * 0.05 : 1.0;
    const dreamFactor = worker && worker.dreamJobActive ? 3.0 : 1.0;
    const favoriteFactor = worker ? 1 + (worker.favoriteWorkBonus ?? 0) : 1.0;
    const harmonyFactor = this.isFloorHarmonyBoostActive(floor.floorIndex) ? 1.2 : 1.0;
    const coupleFactor = floor.coupleBonusActive ? 1.25 : 1.0;
    const levelFactor = 1 + (floor.level - 1) * 0.2;
    const weatherFactor =
      cat === "food" ? SkyWeatherSystem.getInstance().getFoodSalesMultiplier() : 1.0;
    const synergyFactor =
      getFloorSalesMultiplier(this.state.floors, floor.floorIndex) *
      getFloorStockValueMultiplier(this.state.floors, floor.floorIndex);
    const worldFactor = this.getWorldSalesMultiplier();

    const coinsEarned = Math.max(
      1,
      Math.round(
        chosen.unitValue *
          chosen.qualityMultiplier *
          skillFactor *
          dreamFactor *
          favoriteFactor *
          harmonyFactor *
          coupleFactor *
          levelFactor *
          weatherFactor *
          synergyFactor *
          worldFactor,
      ),
    );
    this.addCoins(coinsEarned);
    return { coinsEarned, tier: chosen.tier };
  }

  /**
   * Executes a VIP power on `floorIndex` (Step 9A):
   * - big_spender: 100% buyout of highest unlocked stocked tier
   * - level_mover: instant finish construction; fallback: instant 2.0x restock of unlocked empty tiers
   * - celebrity: converts one worker's Dream Job to that floor + awards +2 Crystals
   */
  public applyVipPower(
    vipType: "big_spender" | "level_mover" | "celebrity",
    floorIndex: number,
  ): {
    kind: "big_spender" | "level_mover" | "celebrity";
    coinsEarned?: number;
    tierName?: string;
    finishedConstruction?: boolean;
    restockedCount?: number;
    convertedNeighborName?: string;
    crystalsAwarded?: number;
    floorName: string;
  } {
    const floor = this.getFloor(floorIndex);
    const floorName = floor?.name ?? `Floor ${floorIndex}`;
    if (!floor) {
      return { kind: vipType, floorName };
    }

    if (vipType === "big_spender") {
      if (this.isCommercialFloor(floor) && floor.constructionRemainingSec <= 0) {
        const cat = floor.type as CommercialCategory;
        const stocked = [...floor.stockTiers]
          .filter((st, idx) => st.currentQuantity > 0 && this.isTierUnlocked(floor, idx as 0 | 1 | 2))
          .sort((a, b) => b.tier - a.tier);
        if (stocked.length > 0) {
          const best = stocked[0];
          const workerId = floor.workerIds[best.tier - 1];
          const worker = workerId ? this.getNeighbor(workerId) : undefined;
          const skillFactor = worker ? 1 + (worker.skills[cat] ?? 0) * 0.05 : 1.0;
          const dreamFactor = worker && worker.dreamJobActive ? 3.0 : 1.0;
          const favoriteFactor = worker ? 1 + (worker.favoriteWorkBonus ?? 0) : 1.0;
          const harmonyFactor = this.isFloorHarmonyBoostActive(floor.floorIndex) ? 1.2 : 1.0;
          const coupleFactor = floor.coupleBonusActive ? 1.25 : 1.0;
          const levelFactor = 1 + (floor.level - 1) * 0.2;
          const worldFactor = this.getWorldSalesMultiplier();
          const qty = best.currentQuantity;
          const coinsEarned = Math.max(
            10,
            Math.round(
              qty *
                best.unitValue *
                best.qualityMultiplier *
                skillFactor *
                dreamFactor *
                favoriteFactor *
                harmonyFactor *
                coupleFactor *
                levelFactor *
                worldFactor,
            ),
          );
          best.currentQuantity = 0;
          this.addCoins(coinsEarned);
          this.emit("stateChanged", this.state);
          this.saveManager.saveNow();
          return { kind: vipType, coinsEarned, tierName: best.name, floorName };
        }
      }
      const fallbackCoins = 120 + floorIndex * 35;
      this.addCoins(fallbackCoins);
      return { kind: vipType, coinsEarned: fallbackCoins, floorName };
    }

    if (vipType === "level_mover") {
      if (floor.constructionRemainingSec > 0) {
        floor.constructionRemainingSec = 0;
        this.addTowerTalkPost({
          id: `post_vip_build_${floor.floorIndex}_${Date.now()}`,
          authorName: "Mayor Cat",
          authorSpecies: "mayor_cat",
          textKey: "towertalk.floor_built",
          params: { floor: floor.name },
          timestampMs: Date.now(),
          read: false,
          floorIndex: floor.floorIndex,
        });
        this.checkAchievements();
        this.emit("floorCompleted", floor);
        this.emit("stateChanged", this.state);
        this.saveManager.saveNow();
        return { kind: vipType, finishedConstruction: true, floorName };
      }

      if (this.isCommercialFloor(floor)) {
        let restockedCount = 0;
        for (let i = 0; i < floor.stockTiers.length; i++) {
          const st = floor.stockTiers[i];
          if (!this.isTierUnlocked(floor, i as 0 | 1 | 2)) continue;
          if (st.currentQuantity > 0 && !st.restocking) continue;
          st.currentQuantity = st.maxQuantity;
          st.qualityMultiplier = 2.0;
          st.restocking = false;
          st.restockRemainingSec = 0;
          restockedCount += 1;
        }
        if (restockedCount > 0) {
          this.emit("stateChanged", this.state);
          this.saveManager.saveNow();
        }
        return { kind: vipType, finishedConstruction: false, restockedCount, floorName };
      }

      return { kind: vipType, finishedConstruction: false, restockedCount: 0, floorName };
    }

    // celebrity: converts one worker's Dream Job to this floor + awards +2 Crystals
    if (this.isCommercialFloor(floor) && floor.constructionRemainingSec <= 0) {
      const assignedIds = floor.workerIds.filter((id): id is string => id !== null);
      const workers = assignedIds
        .map((id) => this.getNeighbor(id))
        .filter((n): n is NeighborData => Boolean(n));
      const candidate = workers.find((w) => w.dreamJobFloorId !== floor.id) ?? workers[0];
      if (candidate) {
        candidate.dreamJobFloorId = floor.id;
        candidate.dreamJobActive = true;
        candidate.dreamJobRewarded = true;
        this.state.crystals += 2;
        this.emit("crystalsChanged", this.state.crystals);
        this.checkAchievements();
        this.emit("stateChanged", this.state);
        this.saveManager.saveNow();
        return {
          kind: vipType,
          convertedNeighborName: candidate.name,
          crystalsAwarded: 2,
          floorName,
        };
      }
    }
    return { kind: vipType, crystalsAwarded: 0, floorName };
  }

  private seekThemeCursor = 0;

  public getSeekEventTheme(): SeekEventTheme {
    return this.state.seekBounty.theme ?? SEEK_EVENT_THEMES[0];
  }

  /**
   * Starts a Seek-and-Find event (cycling Hide & Seek, Special Delivery, TowerTalk Spotlight)
   * when >= 3 Neighbors exist.
   */
  public startSeekBounty(forcedNeighborId?: string): NeighborData | null {
    if (this.state.neighbors.length < 3 && !forcedNeighborId) return null;
    const pool = this.state.neighbors.filter((n) => {
      const displayFloor =
        n.workFloorIndex !== null && (this.getFloor(n.workFloorIndex)?.constructionRemainingSec ?? 1) <= 0
          ? n.workFloorIndex
          : n.homeFloorIndex;
      const f = this.getFloor(displayFloor);
      return Boolean(f && f.constructionRemainingSec <= 0);
    });
    if (pool.length === 0) return null;
    const target =
      (forcedNeighborId ? pool.find((n) => n.id === forcedNeighborId) : undefined) ??
      pool[Math.floor(Math.random() * pool.length)];

    const theme = SEEK_EVENT_THEMES[this.seekThemeCursor % SEEK_EVENT_THEMES.length];
    this.seekThemeCursor += 1;

    this.state.seekBounty = {
      active: true,
      targetNeighborId: target.id,
      rewardCrystals: 1,
      expiresAtMs: Date.now() + 180_000,
      theme,
    };
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return target;
  }

  public getActiveBountyTarget(): NeighborData | null {
    const b = this.state.seekBounty;
    if (!b.active || !b.targetNeighborId) return null;
    if (b.expiresAtMs > 0 && Date.now() > b.expiresAtMs) {
      b.active = false;
      b.targetNeighborId = null;
      this.emit("stateChanged", this.state);
      return null;
    }
    return this.getNeighbor(b.targetNeighborId) ?? null;
  }

  public claimSeekBounty(neighborId: string): NeighborData | null {
    const b = this.state.seekBounty;
    if (!b.active || b.targetNeighborId !== neighborId) return null;
    const target = this.getNeighbor(neighborId);
    const reward = Math.max(1, b.rewardCrystals);
    b.active = false;
    b.targetNeighborId = null;
    b.expiresAtMs = 0;
    this.state.crystals += reward;
    this.emit("crystalsChanged", this.state.crystals);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return target ?? null;
  }

  public isTutorialActive(): boolean {
    return !this.state.tutorialCompleted || this.tutorialReplaying;
  }

  public isTutorialReplay(): boolean {
    return this.tutorialReplaying;
  }

  public getActiveTutorialStep(): number {
    if (this.tutorialReplaying) return this.tutorialReplayStep;
    return this.state.tutorialStep;
  }

  public startTutorialReplay(): void {
    this.tutorialReplaying = true;
    this.tutorialReplayStep = 0;
    this.emit("stateChanged", this.state);
  }

  public exitTutorialReplay(): void {
    if (!this.tutorialReplaying) return;
    this.tutorialReplaying = false;
    this.tutorialReplayStep = 0;
    this.emit("stateChanged", this.state);
  }

  public advanceReplayStep(): void {
    if (!this.tutorialReplaying) return;
    if (this.tutorialReplayStep >= 5) {
      this.exitTutorialReplay();
      return;
    }
    this.tutorialReplayStep += 1;
    this.emit("stateChanged", this.state);
  }

  public setTutorialStep(step: number): void {
    const next = Math.max(0, Math.min(6, Math.floor(step)));
    if (this.state.tutorialStep === next && (next < 6 || this.state.tutorialCompleted)) return;
    this.state.tutorialStep = next;
    if (next >= 6) {
      this.state.tutorialCompleted = true;
      this.tutorialReplaying = false;
    }
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
  }

  public completeTutorial(): void {
    this.state.tutorialStep = 6;
    this.state.tutorialCompleted = true;
    this.tutorialReplaying = false;
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
  }

  public resetTutorial(): void {
    this.state.tutorialStep = 0;
    this.state.tutorialCompleted = false;
    this.tutorialReplaying = false;
    this.tutorialSubOrVipTried = false;
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
  }

  public getTutorialBuildLock(): "residential" | "commercial" | null {
    if (this.state.tutorialCompleted || this.tutorialReplaying) return null;
    if (this.state.tutorialStep === 0) return "residential";
    if (
      this.state.tutorialStep === 2 &&
      !this.state.floors.some((f) => this.isCommercialFloor(f))
    ) {
      return "commercial";
    }
    return null;
  }

  public notifySubLevelOrVipTried(): void {
    this.tutorialSubOrVipTried = true;
    if (!this.state.tutorialCompleted && this.state.tutorialStep === 4) {
      this.setTutorialStep(5);
    }
  }

  public notifyHelpOpened(): void {
    if (!this.state.tutorialCompleted && this.state.tutorialStep === 5) {
      this.completeTutorial();
    }
  }

  public evaluateTutorialProgress(): void {
    if (this.state.tutorialCompleted) return;
    const step = this.state.tutorialStep;
    const hasResidential = this.state.floors.some(
      (f) => f.type === "residential" && f.floorIndex >= 1,
    );
    const hasStaffedCommercial = this.state.floors.some(
      (f) => this.isCommercialFloor(f) && f.workerIds.some((w) => w !== null),
    );
    const hasStockedItem =
      this.state.minigamesCompleted >= 1 ||
      this.state.floors.some(
        (f) =>
          this.isCommercialFloor(f) &&
          f.stockTiers.some((st) => st.currentQuantity > 0 || st.restocking),
      );
    const completedVipOrSub =
      this.tutorialSubOrVipTried ||
      this.state.vipsDelivered >= 1 ||
      (this.state.subLevels?.unlockedSubLevels.length ?? 0) >= 1;

    if (step === 0 && hasResidential) {
      this.setTutorialStep(1);
    } else if (step === 1 && (this.state.elevatorDeliveries >= 1 || this.state.neighbors.length >= 1)) {
      this.setTutorialStep(2);
    } else if (step === 2 && hasStaffedCommercial) {
      this.setTutorialStep(3);
    } else if (step === 3 && hasStockedItem) {
      this.setTutorialStep(4);
    } else if (step === 4 && completedVipOrSub) {
      this.setTutorialStep(5);
    }
  }

  // --- Step 9B: Main Menu, Achievements, Missions, TowerTalk, Daily Gift & Store ---

  /** Formats a local calendar date as YYYY-MM-DD (zero-padded, no UTC shift). */
  public static getLocalDateStr(now = new Date()): string {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, "0");
    const d = String(now.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  public static getDailyLoginReward(day: number): { crystals: number; coins: number } {
    const table: ReadonlyArray<{ crystals: number; coins: number }> = [
      { crystals: 1, coins: 150 },
      { crystals: 1, coins: 250 },
      { crystals: 2, coins: 350 },
      { crystals: 2, coins: 500 },
      { crystals: 3, coins: 700 },
      { crystals: 3, coins: 900 },
      { crystals: 5, coins: 1500 },
    ];
    const idx = Math.max(0, Math.min(6, Math.floor(day) - 1));
    return table[idx];
  }

  public canClaimDailyLogin(now = new Date()): boolean {
    return this.state.dailyLogin.lastClaimDateStr !== GameManager.getLocalDateStr(now);
  }

  public getDailyLoginPreviewDay(now = new Date()): number {
    const last = this.state.dailyLogin.lastClaimDateStr;
    const today = GameManager.getLocalDateStr(now);
    if (last === today) {
      return Math.max(1, Math.min(7, this.state.dailyLogin.streakDay));
    }
    if (!last) return 1;
    const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yesterdayStr = GameManager.getLocalDateStr(yesterday);
    if (last === yesterdayStr) {
      return (Math.max(1, Math.min(7, this.state.dailyLogin.streakDay)) % 7) + 1;
    }
    return 1;
  }

  public claimDailyLogin(now = new Date()): { day: number; crystals: number; coins: number } | null {
    if (!this.canClaimDailyLogin(now)) return null;
    const day = this.getDailyLoginPreviewDay(now);
    const reward = GameManager.getDailyLoginReward(day);
    this.state.dailyLogin = {
      lastClaimDateStr: GameManager.getLocalDateStr(now),
      streakDay: day,
    };
    const nextCoins = this.getCoins().add(BigNumber.fromNumber(reward.coins));
    const nextTotal = BigNumber.fromJSON(this.state.totalCoinsEarned).add(BigNumber.fromNumber(reward.coins));
    this.state.coins = nextCoins.toJSON();
    this.state.totalCoinsEarned = nextTotal.toJSON();
    this.state.crystals += reward.crystals;
    this.checkAchievements();
    this.emit("coinsChanged", nextCoins);
    this.emit("crystalsChanged", this.state.crystals);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return { day, ...reward };
  }

  public claimAchievement(achievementId: string): number {
    this.checkAchievements();
    const ach = this.state.achievements.find((a) => a.id === achievementId);
    if (!ach || !ach.unlocked || ach.claimed) return 0;
    ach.claimed = true;
    this.state.crystals += ach.rewardCrystals;
    this.emit("crystalsChanged", this.state.crystals);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return ach.rewardCrystals;
  }

  public claimMission(missionId: string): { coins: number; crystals: number } | null {
    const mission = this.state.missions.find((m) => m.id === missionId);
    if (!mission || !mission.completed || mission.claimed) return null;
    mission.claimed = true;
    const nextCoins = this.getCoins().add(BigNumber.fromNumber(mission.rewardCoins));
    const nextTotal = BigNumber.fromJSON(this.state.totalCoinsEarned).add(BigNumber.fromNumber(mission.rewardCoins));
    this.state.coins = nextCoins.toJSON();
    this.state.totalCoinsEarned = nextTotal.toJSON();
    this.state.crystals += mission.rewardCrystals;
    this.checkAchievements();
    this.emit("coinsChanged", nextCoins);
    this.emit("crystalsChanged", this.state.crystals);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return { coins: mission.rewardCoins, crystals: mission.rewardCrystals };
  }

  public markAllTowerTalkRead(): void {
    let changed = false;
    for (const post of this.state.towerTalk) {
      if (!post.read) {
        post.read = true;
        changed = true;
      }
    }
    if (this.state.unreadTowerTalkCount !== 0) {
      this.state.unreadTowerTalkCount = 0;
      changed = true;
    }
    if (changed) {
      this.emit("stateChanged", this.state);
      this.saveManager.saveNow();
    }
  }

  public getElevatorUpgradeCost(): number {
    if (this.state.elevatorSpeedLevel >= 10) return 0;
    return 4 + (Math.max(1, this.state.elevatorSpeedLevel) - 1) * 3;
  }

  public upgradeElevatorSpeed(): { ok: boolean; cost: number; level: number } {
    const level = Math.max(1, this.state.elevatorSpeedLevel);
    if (level >= 10) return { ok: false, cost: 0, level };
    const cost = this.getElevatorUpgradeCost();
    if (!this.spendCrystals(cost)) {
      return { ok: false, cost, level };
    }
    this.state.elevatorSpeedLevel = level + 1;
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return { ok: true, cost, level: this.state.elevatorSpeedLevel };
  }

  public getExchangeCoinOffer(crystalCost = 2): BigNumber {
    const base = BigNumber.floorCost(this.getBuiltFloorCount()).toNumber();
    const scaled = Math.max(400, Math.round(base * 0.35 * (crystalCost / 2)));
    return BigNumber.fromNumber(scaled);
  }

  public exchangeCrystalsForCoins(crystalCost = 2): BigNumber | null {
    const offer = this.getExchangeCoinOffer(crystalCost);
    if (!this.spendCrystals(crystalCost)) return null;
    this.addCoins(offer);
    return offer;
  }

  public hasOpenApartmentSlot(): boolean {
    return this.state.floors.some(
      (f) => f.type === "residential" && f.constructionRemainingSec <= 0 && f.residentIds.length < MAX_APARTMENT_RESIDENTS,
    );
  }

  public getOpenApartmentFloors(): FloorData[] {
    return this.state.floors.filter(
      (f) => f.type === "residential" && f.constructionRemainingSec <= 0 && f.residentIds.length < MAX_APARTMENT_RESIDENTS,
    );
  }

  public canRelocateFloor(floorIndex: number): boolean {
    const floor = this.getFloor(floorIndex);
    return Boolean(
      floor &&
        floor.floorIndex >= 1 &&
        floor.type !== "cargo_bay" &&
        floor.type !== "lobby" &&
        floor.constructionRemainingSec <= 0,
    );
  }

  /**
   * Atomically swaps two built Residential/Commercial floors (F1+), updating
   * all Neighbor home/work references and TowerTalk post links.
   */
  public relocateFloor(
    sourceIndex: number,
    targetIndex: number,
  ): { ok: boolean; mode: "swapped"; floorName: string; targetName: string } {
    if (sourceIndex === targetIndex || !this.canRelocateFloor(sourceIndex)) {
      return { ok: false, mode: "swapped", floorName: "", targetName: "" };
    }
    const source = this.getFloor(sourceIndex);
    const target = this.getFloor(targetIndex);
    if (!source || !target || target.floorIndex < 1 || target.type === "cargo_bay" || target.type === "lobby") {
      return { ok: false, mode: "swapped", floorName: "", targetName: "" };
    }

    source.floorIndex = targetIndex;
    target.floorIndex = sourceIndex;

    for (const n of this.state.neighbors) {
      if (n.homeFloorIndex === sourceIndex) {
        n.homeFloorIndex = targetIndex;
      } else if (n.homeFloorIndex === targetIndex) {
        n.homeFloorIndex = sourceIndex;
      }
      if (n.workFloorIndex === sourceIndex) {
        n.workFloorIndex = targetIndex;
      } else if (n.workFloorIndex === targetIndex) {
        n.workFloorIndex = sourceIndex;
      }
    }

    for (const post of this.state.towerTalk) {
      if (post.floorIndex === sourceIndex) {
        post.floorIndex = targetIndex;
      } else if (post.floorIndex === targetIndex) {
        post.floorIndex = sourceIndex;
      }
    }

    this.state.floors.sort((a, b) => a.floorIndex - b.floorIndex);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return { ok: true, mode: "swapped", floorName: source.name, targetName: target.name };
  }

  public buyStoreNeighbor(costCrystals = 3): NeighborData | null {
    if (!this.hasOpenApartmentSlot()) return null;
    if (!this.spendCrystals(costCrystals)) return null;
    const species = ALL_SPECIES[Math.floor(Math.random() * ALL_SPECIES.length)];
    const hatPool = this.state.unlockedHats.length > 0 ? this.state.unlockedHats : (["none"] as HatId[]);
    const hatId = hatPool[Math.floor(Math.random() * hatPool.length)];
    return this.moveInNewNeighbor(species, hatId);
  }

  public getOldestConstructingFloor(): FloorData | undefined {
    return this.state.floors
      .filter((f) => f.constructionRemainingSec > 0)
      .sort((a, b) => a.floorIndex - b.floorIndex)[0];
  }

  public buyStoreLevelFinish(costCrystals = 5): FloorData | null {
    const target = this.getOldestConstructingFloor();
    if (!target) return null;
    if (!this.spendCrystals(costCrystals)) return null;
    target.constructionRemainingSec = 0;
    this.addTowerTalkPost({
      id: `post_store_build_${target.floorIndex}_${Date.now()}`,
      authorName: "Mayor Cat",
      authorSpecies: "mayor_cat",
      textKey: "towertalk.floor_built",
      params: { floor: target.name },
      timestampMs: Date.now(),
      read: false,
      floorIndex: target.floorIndex,
    });
    this.checkAchievements();
    this.emit("floorCompleted", target);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return target;
  }

  /**
   * Step 10 offline simulation:
   * - Clamps elapsedSec >= 0 (protects against clock skew)
   * - Advances construction & restock timers by full elapsedSec
   * - Clamps passive Coin time window to 8h (28,800s):
   *   - Auto-managed (`hasManager`) or Level-10 shops earn the full clamped window
   *   - Non-auto-managed shops cap at remaining stock value and deplete stock
   */
  public processOfflineElapsed(rawElapsedSec: number): OfflineProgressResult {
    const elapsedSec = Number.isFinite(rawElapsedSec) ? Math.max(0, Math.floor(rawElapsedSec)) : 0;
    const finishedFloors: string[] = [];

    for (const floor of this.state.floors) {
      if (floor.constructionRemainingSec > 0) {
        floor.constructionRemainingSec = Math.max(0, floor.constructionRemainingSec - elapsedSec);
        if (floor.constructionRemainingSec === 0) {
          finishedFloors.push(floor.name);
          this.addTowerTalkPost({
            id: `post_offline_built_${floor.floorIndex}_${Date.now()}`,
            authorName: "Mayor Cat",
            authorSpecies: "mayor_cat",
            textKey: "towertalk.floor_built",
            params: { floor: floor.name },
            timestampMs: Date.now(),
            read: false,
            floorIndex: floor.floorIndex,
          });
          this.emit("floorCompleted", floor);
        }
      }
    }

    const maxCoinSec = 8 * 3600;
    const cappedSec = Math.min(elapsedSec, maxCoinSec);
    const capped = elapsedSec > maxCoinSec;

    let earnedRaw = 0;
    let depletedTiers = 0;

    if (cappedSec > 0) {
      for (const floor of this.state.floors) {
        if (
          floor.type === "cargo_bay" ||
          floor.type === "lobby" ||
          floor.type === "residential" ||
          floor.constructionRemainingSec > 0
        ) {
          continue;
        }
        const cat = floor.type as CommercialCategory;
        const autoManaged = Boolean(floor.hasManager || floor.level >= 10);
        const levelFactor = 1 + (floor.level - 1) * 0.2;
        const coupleFactor = floor.coupleBonusActive ? 1.25 : 1.0;

        for (const tier of floor.stockTiers) {
          if (tier.currentQuantity <= 0) continue;
          const slotIdx = tier.tier - 1;
          const workerId = floor.workerIds[slotIdx];
          const worker = workerId ? this.getNeighbor(workerId) : undefined;
          if (!worker && !floor.hasManager) continue;

          const skillFactor = worker ? 1 + (worker.skills[cat] ?? 0) * 0.05 : 1.0;
          const dreamFactor = worker && worker.dreamJobActive ? 3.0 : 1.0;
          const favoriteFactor = worker ? 1 + (worker.favoriteWorkBonus ?? 0) : 1.0;
          const baseUnitsPerSec = 0.25 * levelFactor;
          const expectedUnits = baseUnitsPerSec * cappedSec;
          const unitPrice =
            tier.unitValue *
            tier.qualityMultiplier *
            skillFactor *
            dreamFactor *
            favoriteFactor *
            levelFactor *
            coupleFactor;

          if (autoManaged) {
            earnedRaw += expectedUnits * unitPrice;
          } else {
            const soldUnits = Math.min(tier.currentQuantity, Math.floor(expectedUnits));
            if (soldUnits > 0) {
              earnedRaw += soldUnits * unitPrice;
              tier.currentQuantity = Math.max(0, tier.currentQuantity - soldUnits);
              if (tier.currentQuantity === 0) {
                depletedTiers++;
              }
            } else if (expectedUnits > 0) {
              // Short offline window (< 4s): still award proportional fraction without wiping stock
              earnedRaw += Math.min(tier.currentQuantity, expectedUnits) * unitPrice;
            }
          }
        }
      }
    }

    // Advance active restock timers after calculating sales so newly-completed restocks stay stocked
    this.tickRestockTimers(elapsedSec);

    const earned = BigNumber.fromNumber(Math.max(0, Math.round(earnedRaw)));
    if (earned.toNumber() > 0) {
      this.addCoins(earned);
    } else {
      this.checkAchievements();
      this.emit("stateChanged", this.state);
      this.saveManager.saveNow();
    }

    return {
      coinsEarned: earned,
      finishedFloors,
      elapsedSec,
      cappedSec,
      capped,
      depletedTiers,
      stockDepleted: depletedTiers > 0,
    };
  }

  /**
   * Temporary helper for Settings/DevTools offline simulation.
   */
  public simulateOfflinePreview(seconds = 7200): OfflineProgressResult {
    return this.processOfflineElapsed(seconds);
  }

  // --- Step 10.5: Developer Cheat Helpers (called exclusively by DevCheatModal) ---

  public multiplyCoins(factor: number): BigNumber {
    const current = this.getCoins();
    const base = current.toNumber() > 0 ? current : BigNumber.fromNumber(1);
    const next = base.multiplyFloat(factor);
    this.state.coins = next.toJSON();
    this.emit("coinsChanged", next);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return next;
  }

  public finishAllConstruction(): string[] {
    const finished: string[] = [];
    for (const floor of this.state.floors) {
      if (floor.constructionRemainingSec > 0) {
        floor.constructionRemainingSec = 0;
        finished.push(floor.name);
        this.emit("floorCompleted", floor);
      }
    }
    if (finished.length > 0) {
      this.checkAchievements();
      this.emit("stateChanged", this.state);
      this.saveManager.saveNow();
    }
    return finished;
  }

  public restockAllShopsPerfect(): number {
    let count = 0;
    for (const floor of this.state.floors) {
      if (!this.isCommercialFloor(floor) || floor.constructionRemainingSec > 0) continue;
      for (let i = 0; i < floor.stockTiers.length; i++) {
        if (!this.isTierUnlocked(floor, i as 0 | 1 | 2)) continue;
        const st = floor.stockTiers[i];
        st.currentQuantity = st.maxQuantity;
        st.restocking = false;
        st.restockRemainingSec = 0;
        st.qualityMultiplier = 2.0;
        count++;
      }
    }
    if (count > 0) {
      this.checkAchievements();
      this.emit("stateChanged", this.state);
      this.saveManager.saveNow();
    }
    return count;
  }

  public maxElevatorSpeed(): number {
    this.state.elevatorSpeedLevel = 10;
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return this.state.elevatorSpeedLevel;
  }

  public unlockAllCosmetics(): { decorAdded: number; hatsAdded: number } {
    let decorAdded = 0;
    let hatsAdded = 0;
    for (const d of ALL_DECOR) {
      if (!this.state.unlockedDecor.includes(d)) {
        this.state.unlockedDecor.push(d);
        decorAdded++;
      }
    }
    for (const h of ALL_HATS) {
      if (!this.state.unlockedHats.includes(h)) {
        this.state.unlockedHats.push(h);
        hatsAdded++;
      }
    }
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return { decorAdded, hatsAdded };
  }

  /**
   * Step 11 atomic floor swap:
   * Swaps `floorIndex` of two built floors (>= 1), atomically updates all affected
   * Neighbor `homeFloorIndex`/`workFloorIndex` references, recalculates couples,
   * emits stateChanged (re-evaluating synergies immediately), and saves.
   */
  public swapFloors(floorIndexA: number, floorIndexB: number): boolean {
    if (floorIndexA === floorIndexB || floorIndexA < 1 || floorIndexB < 1) {
      return false;
    }
    const floorA = this.state.floors.find((f) => f.floorIndex === floorIndexA);
    const floorB = this.state.floors.find((f) => f.floorIndex === floorIndexB);
    if (!floorA || !floorB) return false;

    floorA.floorIndex = floorIndexB;
    floorB.floorIndex = floorIndexA;

    for (const nbr of this.state.neighbors) {
      if (nbr.homeFloorIndex === floorIndexA) {
        nbr.homeFloorIndex = floorIndexB;
      } else if (nbr.homeFloorIndex === floorIndexB) {
        nbr.homeFloorIndex = floorIndexA;
      }
      if (nbr.workFloorIndex === floorIndexA) {
        nbr.workFloorIndex = floorIndexB;
      } else if (nbr.workFloorIndex === floorIndexB) {
        nbr.workFloorIndex = floorIndexA;
      }
    }

    this.state.floors.sort((x, y) => x.floorIndex - y.floorIndex);
    this.recomputeCoupleBonuses();
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public summonNeighborToOpenApt(): NeighborData | null {
    const openApt = this.state.floors.find(
      (f) => f.type === "residential" && f.constructionRemainingSec <= 0 && f.residentIds.length < MAX_APARTMENT_RESIDENTS,
    );
    if (!openApt) return null;
    const species = ALL_SPECIES[Math.floor(Math.random() * ALL_SPECIES.length)];
    const pool = this.state.unlockedHats.length > 0 ? this.state.unlockedHats : (["none"] as HatId[]);
    const hat = pool[Math.floor(Math.random() * pool.length)];
    return this.moveInNewNeighbor(species, hat, openApt.floorIndex);
  }

  // --- Step 13A: Food Tastes, Snack Pantry & Pocket Items ---

  public hasBuiltFoodFloor(): boolean {
    return this.state.floors.some(
      (f) => f.type === "food" && f.constructionRemainingSec <= 0,
    );
  }

  public getSnackCount(snackId: SnackId): number {
    return this.state.snackPantry?.[snackId] ?? 0;
  }

  public buySnack(snackId: SnackId, quantity = 1): boolean {
    if (!this.hasBuiltFoodFloor()) return false;
    const item = getSnackCatalogItem(snackId);
    const qty = Math.max(1, Math.floor(quantity));
    const totalCost = item.costCoins * qty;
    if (!this.spendCoins(totalCost)) return false;
    if (!this.state.snackPantry) {
      this.state.snackPantry = createEmptySnackPantry();
    }
    this.state.snackPantry[snackId] = (this.state.snackPantry[snackId] ?? 0) + qty;
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public feedNeighborSnack(neighborId: string, snackId: SnackId): FeedSnackOutcome | null {
    const neighbor = this.getNeighbor(neighborId);
    if (!neighbor) return null;
    if (!this.state.snackPantry) {
      this.state.snackPantry = createEmptySnackPantry();
    }
    const count = this.state.snackPantry[snackId] ?? 0;
    if (count <= 0) return null;

    this.state.snackPantry[snackId] = count - 1;
    const outcome = applySnackFeeding(neighbor, snackId, this.getRooftopHappinessXpMultiplier());

    // Post TowerTalk highlight when discovering / serving their All-Time Favorite snack!
    if (outcome.tier === "favorite") {
      const snackItem = getSnackCatalogItem(snackId);
      const snackLabel = I18n.t(snackItem.nameKey as Parameters<typeof I18n.t>[0]);
      this.addTowerTalkPost({
        id: `post_fav_${neighbor.id}_${Date.now()}`,
        authorName: neighbor.name,
        authorSpecies: neighbor.species,
        textKey: "social.fav_towertalk",
        params: { name: neighbor.name, snack: snackLabel },
        timestampMs: Date.now(),
        read: false,
        floorIndex: neighbor.homeFloorIndex,
      });
    }

    this.emit("neighborFed", outcome);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return outcome;
  }

  public buyAndFeedSnack(
    neighborId: string,
    snackId: SnackId,
  ): { ok: boolean; reason?: "no_food_floor" | "no_coins" | "no_neighbor"; outcome?: FeedSnackOutcome } {
    const neighbor = this.getNeighbor(neighborId);
    if (!neighbor) return { ok: false, reason: "no_neighbor" };

    // Use owned pantry snack first if available!
    if (this.getSnackCount(snackId) > 0) {
      const outcome = this.feedNeighborSnack(neighborId, snackId);
      return outcome ? { ok: true, outcome } : { ok: false, reason: "no_neighbor" };
    }

    if (!this.hasBuiltFoodFloor()) {
      return { ok: false, reason: "no_food_floor" };
    }
    if (!this.buySnack(snackId, 1)) {
      return { ok: false, reason: "no_coins" };
    }
    const outcome = this.feedNeighborSnack(neighborId, snackId);
    return outcome ? { ok: true, outcome } : { ok: false, reason: "no_neighbor" };
  }

  // --- Step 13B: Pure-Reward Apartment Problem Bubbles (NO naptime dreams, ZERO penalties) ---

  public isFloorHarmonyBoostActive(floorIndex: number): boolean {
    const now = Date.now();
    if ((this.state.subLevels?.hotSpringHarmonyUntilMs ?? 0) > now) {
      return true;
    }
    const floor = this.getFloor(floorIndex);
    if (!floor) return false;
    return floor.workerIds.some((id) => {
      if (!id) return false;
      const w = this.getNeighbor(id);
      return Boolean(w && w.harmonyBoostUntilMs > now);
    });
  }

  public getActiveProblemBubbles(): ActiveProblemBubble[] {
    const list: ActiveProblemBubble[] = [];
    for (const n of this.state.neighbors) {
      if (!n.activeProblem) continue;
      const home = this.getFloor(n.homeFloorIndex);
      if (!home || home.type !== "residential" || home.constructionRemainingSec > 0) continue;
      list.push({
        neighborId: n.id,
        floorIndex: home.floorIndex,
        problem: n.activeProblem,
      });
    }
    return list.sort((a, b) => a.problem.createdAtMs - b.problem.createdAtMs);
  }

  private grantNeighborHappinessXp(neighbor: NeighborData, amount: number): {
    levelsGained: number;
    giftedItems: PocketItemId[];
  } {
    const startLevel = neighbor.happinessLevel;
    let levelsGained = 0;
    const giftedItems: PocketItemId[] = [];
    if (neighbor.happinessLevel < HAPPINESS_MAX_LEVEL) {
      const scaled = Math.max(0, Math.round(amount * this.getRooftopHappinessXpMultiplier()));
      neighbor.happinessXp += scaled;
      while (
        neighbor.happinessLevel < HAPPINESS_MAX_LEVEL &&
        neighbor.happinessXp >= xpForNextHappinessLevel(neighbor.happinessLevel)
      ) {
        neighbor.happinessXp -= xpForNextHappinessLevel(neighbor.happinessLevel);
        neighbor.happinessLevel += 1;
        levelsGained += 1;
      }
      if (neighbor.happinessLevel >= HAPPINESS_MAX_LEVEL) {
        neighbor.happinessXp = 0;
      }
      for (const milestone of HAPPINESS_MILESTONE_LEVELS) {
        if (startLevel < milestone && neighbor.happinessLevel >= milestone) {
          const item = grantNextPocketItem(neighbor);
          if (item) giftedItems.push(item);
        }
      }
      if (levelsGained > 0) {
        this.checkCosmeticMilestoneUnlocks();
      }
    }
    return { levelsGained, giftedItems };
  }

  public spawnProblemBubble(
    preferredKind?: "orange" | "blue" | "pink",
    force = false,
  ): ActiveProblemBubble | null {
    const builtApts = new Set(
      this.state.floors
        .filter((f) => f.type === "residential" && f.constructionRemainingSec <= 0)
        .map((f) => f.floorIndex),
    );
    const active = this.getActiveProblemBubbles();
    if (active.length >= 2) {
      if (!force) return null;
      // Clear oldest active bubble so DevCheat testing always spawns cleanly (still max 2 active!)
      const oldest = this.getNeighbor(active[0].neighborId);
      if (oldest) oldest.activeProblem = null;
    }

    const candidates = this.state.neighbors.filter(
      (n) => builtApts.has(n.homeFloorIndex) && !n.activeProblem,
    );
    if (candidates.length === 0) return null;

    const kinds: Array<"orange" | "blue" | "pink"> = preferredKind
      ? [preferredKind]
      : ["orange", "blue", "pink"];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];

    const now = Date.now();
    let chosen: NeighborData | undefined;
    let problem: ProblemBubbleData | null = null;

    if (kind === "pink") {
      const singles = candidates.filter((n) => n.relationshipStatus !== "couple");
      for (const s of singles) {
        const other = this.state.neighbors.find(
          (o) => o.id !== s.id && o.relationshipStatus !== "couple",
        );
        if (other) {
          chosen = s;
          problem = { kind: "pink", partnerNeighborId: other.id, createdAtMs: now };
          break;
        }
      }
      if (!problem && force && this.state.neighbors.length >= 2) {
        const s = candidates[0];
        const other = this.state.neighbors.find((o) => o.id !== s.id);
        if (other) {
          chosen = s;
          problem = { kind: "pink", partnerNeighborId: other.id, createdAtMs: now };
        }
      }
      if (!problem) {
        if (preferredKind === "pink") return null;
        return this.spawnProblemBubble("orange", force);
      }
    } else if (kind === "blue") {
      // Prefer roommate in same apartment, else any other Neighbor in the tower
      for (const n of candidates) {
        const roommate = this.state.neighbors.find(
          (o) => o.id !== n.id && o.homeFloorIndex === n.homeFloorIndex,
        );
        if (roommate) {
          chosen = n;
          problem = { kind: "blue", partnerNeighborId: roommate.id, createdAtMs: now };
          break;
        }
      }
      if (!problem) {
        const n = candidates[0];
        const other = this.state.neighbors.find((o) => o.id !== n.id);
        if (other) {
          chosen = n;
          problem = { kind: "blue", partnerNeighborId: other.id, createdAtMs: now };
        }
      }
      if (!problem) {
        if (preferredKind === "blue") return null;
        return this.spawnProblemBubble("orange", force);
      }
    } else {
      chosen = candidates[Math.floor(Math.random() * candidates.length)];
      const pool: SnackId[] = [
        chosen.tasteProfile.favorite,
        ...chosen.tasteProfile.likes,
      ];
      const snackId =
        pool[Math.floor(Math.random() * pool.length)] ??
        ALL_SNACKS[Math.floor(Math.random() * ALL_SNACKS.length)];
      problem = { kind: "orange", snackId, createdAtMs: now };
    }

    if (!chosen || !problem) return null;
    chosen.activeProblem = problem;
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return {
      neighborId: chosen.id,
      floorIndex: chosen.homeFloorIndex,
      problem,
    };
  }

  public resolveOrangeProblem(neighborId: string): {
    coins: number;
    xp: number;
    crystals: number;
    levelsGained: number;
    giftedItems: PocketItemId[];
  } | null {
    const neighbor = this.getNeighbor(neighborId);
    if (!neighbor || neighbor.activeProblem?.kind !== "orange") return null;

    neighbor.activeProblem = null;
    const coins = 120 + neighbor.homeFloorIndex * 35;
    const xp = 40;
    const crystals = Math.random() < 0.35 ? 1 : 0;

    const prog = this.grantNeighborHappinessXp(neighbor, xp);
    this.addCoins(coins);
    if (crystals > 0) {
      this.addCrystals(crystals);
    }
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return { coins, xp, crystals, ...prog };
  }

  public resolveBlueProblem(
    neighborId: string,
    _choice: "tea" | "listen",
  ): {
    neighborName: string;
    partnerName: string;
    harmonyUntilMs: number;
    crystals: number;
    xp: number;
    giftedItems: PocketItemId[];
  } | null {
    const neighbor = this.getNeighbor(neighborId);
    if (!neighbor || neighbor.activeProblem?.kind !== "blue") return null;

    const partnerId = neighbor.activeProblem.partnerNeighborId;
    const partner = partnerId ? this.getNeighbor(partnerId) : undefined;

    neighbor.activeProblem = null;
    if (
      partner &&
      partner.activeProblem?.kind === "blue" &&
      partner.activeProblem.partnerNeighborId === neighborId
    ) {
      partner.activeProblem = null;
    }

    const harmonyUntilMs = Date.now() + 5 * 60 * 1000; // 5-minute HARMONY BOOST (+20% sales/stock value)
    neighbor.harmonyBoostUntilMs = harmonyUntilMs;
    if (partner) partner.harmonyBoostUntilMs = harmonyUntilMs;

    const xp = 45;
    const p1 = this.grantNeighborHappinessXp(neighbor, xp);
    const p2 = partner ? this.grantNeighborHappinessXp(partner, xp) : { levelsGained: 0, giftedItems: [] };
    this.addCrystals(1);

    const partnerName = partner?.name ?? neighbor.name;
    this.addTowerTalkPost({
      id: `post_harmony_${neighbor.id}_${Date.now()}`,
      authorName: "Mayor Cat",
      authorSpecies: "mayor_cat",
      textKey: "bubble.blue.towertalk",
      params: { a: neighbor.name, b: partnerName },
      timestampMs: Date.now(),
      read: false,
      floorIndex: neighbor.homeFloorIndex,
    });

    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return {
      neighborName: neighbor.name,
      partnerName,
      harmonyUntilMs,
      crystals: 1,
      xp,
      giftedItems: [...p1.giftedItems, ...p2.giftedItems],
    };
  }

  public getPinkCrushChance(
    a: NeighborData,
    b: NeighborData,
    style: "sweet" | "goofy" | "bold",
  ): number {
    const compat = computeCompatibility(a, b).score;
    const favored =
      (style === "sweet" && (b.personality === "cozy" || b.personality === "zen")) ||
      (style === "goofy" && (b.personality === "cheerful" || b.personality === "foodie")) ||
      (style === "bold" && (b.personality === "curious" || b.personality === "artsy"));
    const styleBonus = favored ? 12 : 4;
    return Math.min(98, Math.max(45, Math.round(40 + compat * 0.55 + styleBonus)));
  }

  public resolvePinkCrush(
    neighborId: string,
    style: "sweet" | "goofy" | "bold",
  ): {
    accepted: boolean;
    neighborId: string;
    neighborName: string;
    partnerId: string;
    partnerName: string;
    alreadyRoommates: boolean;
    chance: number;
  } | null {
    const neighbor = this.getNeighbor(neighborId);
    if (!neighbor || neighbor.activeProblem?.kind !== "pink") return null;
    const partner = neighbor.activeProblem.partnerNeighborId
      ? this.getNeighbor(neighbor.activeProblem.partnerNeighborId)
      : undefined;
    if (!partner) {
      neighbor.activeProblem = null;
      this.emit("stateChanged", this.state);
      this.saveManager.saveNow();
      return null;
    }

    const chance = this.getPinkCrushChance(neighbor, partner, style);
    const accepted = Math.random() * 100 < chance;

    neighbor.activeProblem = null;
    if (
      partner.activeProblem?.kind === "pink" &&
      partner.activeProblem.partnerNeighborId === neighborId
    ) {
      partner.activeProblem = null;
    }

    if (accepted) {
      // Clear any previous mismatched link cleanly
      if (neighbor.partnerId && neighbor.partnerId !== partner.id) {
        const old = this.getNeighbor(neighbor.partnerId);
        if (old && old.partnerId === neighbor.id) {
          old.partnerId = null;
          old.relationshipStatus = "roommates";
        }
      }
      if (partner.partnerId && partner.partnerId !== neighbor.id) {
        const old = this.getNeighbor(partner.partnerId);
        if (old && old.partnerId === partner.id) {
          old.partnerId = null;
          old.relationshipStatus = "roommates";
        }
      }
      neighbor.relationshipStatus = "couple";
      neighbor.partnerId = partner.id;
      partner.relationshipStatus = "couple";
      partner.partnerId = neighbor.id;
      this.recomputeCoupleBonuses();
      this.addTowerTalkPost({
        id: `post_crush_${neighbor.id}_${Date.now()}`,
        authorName: "Mayor Cat",
        authorSpecies: "mayor_cat",
        textKey: "bubble.pink.towertalk",
        params: { a: neighbor.name, b: partner.name },
        timestampMs: Date.now(),
        read: false,
        floorIndex: neighbor.homeFloorIndex,
      });
    } else {
      // Friendly "pals first" — ZERO penalty, cozy XP gift!
      this.grantNeighborHappinessXp(neighbor, 20);
      this.grantNeighborHappinessXp(partner, 20);
    }

    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return {
      accepted,
      neighborId: neighbor.id,
      neighborName: neighbor.name,
      partnerId: partner.id,
      partnerName: partner.name,
      alreadyRoommates: neighbor.homeFloorIndex === partner.homeFloorIndex,
      chance,
    };
  }

  /**
   * Moves a newly formed Couple into the same Residential apartment (skipping Step 6's 80/20 roll):
   * - Moves into an open slot if available (< 4/4)
   * - OR swaps with a single/uncoupled roommate if full
   */
  public moveCoupleInTogether(
    neighborId: string,
    partnerId: string,
  ): { ok: boolean; floorIndex: number; swappedName?: string } {
    const a = this.getNeighbor(neighborId);
    const b = this.getNeighbor(partnerId);
    if (!a || !b) return { ok: false, floorIndex: 1 };
    if (a.homeFloorIndex === b.homeFloorIndex) {
      return { ok: true, floorIndex: a.homeFloorIndex };
    }

    const homeA = this.getFloor(a.homeFloorIndex);
    const homeB = this.getFloor(b.homeFloorIndex);
    if (!homeA || !homeB) return { ok: false, floorIndex: a.homeFloorIndex };

    if (homeA.residentIds.length < MAX_APARTMENT_RESIDENTS) {
      homeB.residentIds = homeB.residentIds.filter((id) => id !== b.id);
      homeA.residentIds.push(b.id);
      b.homeFloorIndex = homeA.floorIndex;
      this.recomputeCoupleBonuses();
      this.emit("stateChanged", this.state);
      this.saveManager.saveNow();
      return { ok: true, floorIndex: homeA.floorIndex };
    }

    // Apartment A is full (4/4): swap `b` with an uncoupled roommate in Apartment A
    const swapTargetId = homeA.residentIds.find((id) => {
      if (id === a.id) return false;
      const r = this.getNeighbor(id);
      return Boolean(r && r.relationshipStatus !== "couple");
    });
    if (!swapTargetId) {
      // Fallback: if homeB has space, move `a` into `homeB`!
      if (homeB.residentIds.length < MAX_APARTMENT_RESIDENTS) {
        homeA.residentIds = homeA.residentIds.filter((id) => id !== a.id);
        homeB.residentIds.push(a.id);
        a.homeFloorIndex = homeB.floorIndex;
        this.recomputeCoupleBonuses();
        this.emit("stateChanged", this.state);
        this.saveManager.saveNow();
        return { ok: true, floorIndex: homeB.floorIndex };
      }
      return { ok: false, floorIndex: homeA.floorIndex };
    }

    const swapTarget = this.getNeighbor(swapTargetId);
    homeA.residentIds = homeA.residentIds.map((id) => (id === swapTargetId ? b.id : id));
    homeB.residentIds = homeB.residentIds.map((id) => (id === b.id ? swapTargetId : id));
    b.homeFloorIndex = homeA.floorIndex;
    if (swapTarget) swapTarget.homeFloorIndex = homeB.floorIndex;

    this.recomputeCoupleBonuses();
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return {
      ok: true,
      floorIndex: homeA.floorIndex,
      swappedName: swapTarget?.name,
    };
  }

  // --- Step 14: Living Rooftop Terrace & Downward Sub-Levels ---

  public hasRooftopProp(propId: RooftopPropId): boolean {
    return Boolean(this.state.rooftop?.unlockedProps?.includes(propId));
  }

  public getRooftopFoodCapMultiplier(): number {
    return this.hasRooftopProp("roof_greenhouse") ? 1.1 : 1.0;
  }

  public getRooftopVipRateMultiplier(): number {
    return this.hasRooftopProp("roof_telescope") ? 1.1 : 1.0;
  }

  public getRooftopHappinessXpMultiplier(): number {
    return this.hasRooftopProp("roof_koi_fountain") ? 1.15 : 1.0;
  }

  public unlockRooftopProp(propId: RooftopPropId): boolean {
    if (!this.state.rooftop) {
      this.state.rooftop = { unlockedProps: [] };
    }
    if (this.state.rooftop.unlockedProps.includes(propId)) return false;
    const spec = getRooftopPropSpec(propId);
    if (!this.spendCrystals(spec.costCrystals)) return false;

    this.state.rooftop.unlockedProps.push(propId);
    // Rooftop Greenhouse immediately lifts existing Food stock caps by +10%
    if (propId === "roof_greenhouse") {
      for (const floor of this.state.floors) {
        if (floor.type !== "food") continue;
        for (const tier of floor.stockTiers) {
          tier.maxQuantity = Math.round(tier.maxQuantity * 1.1);
        }
      }
    }

    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public hasSubLevel(subId: SubLevelId): boolean {
    return Boolean(this.state.subLevels?.unlockedSubLevels?.includes(subId));
  }

  public getNextExcavateSubLevel() {
    const unlocked = this.state.subLevels?.unlockedSubLevels ?? [];
    return getNextSubLevelSpec(unlocked);
  }

  public excavateNextSubLevel(): FloorData | null {
    if (!this.state.subLevels) {
      this.state.subLevels = {
        unlockedSubLevels: [],
        vaultLastClaimDateStr: null,
        hotSpringHarmonyUntilMs: 0,
      };
    }
    const spec = getNextSubLevelSpec(this.state.subLevels.unlockedSubLevels);
    if (!spec) return null;
    if (!this.spendCoins(spec.costCoins)) return null;

    this.state.subLevels.unlockedSubLevels.push(spec.id);
    const existing = this.state.floors.find((f) => f.floorIndex === spec.floorIndex);
    let floor: FloorData;
    if (existing) {
      floor = existing;
    } else {
      floor = {
        id: spec.id,
        floorIndex: spec.floorIndex,
        type: "cargo_bay",
        name: spec.name,
        spriteKey: spec.spriteKey,
        residentIds: [],
        workerIds: [null, null, null],
        decor: { wall: null, floor: null, accent: null },
        stockTiers: [],
        constructionRemainingSec: 0,
        constructionTotalSec: 0,
        hasManager: false,
        autoStockEnabled: false,
        level: 1,
        coupleBonusActive: false,
      };
      this.state.floors.push(floor);
      this.state.floors.sort((a, b) => a.floorIndex - b.floorIndex);
    }

    this.addTowerTalkPost({
      id: `post_sub_${spec.id}_${Date.now()}`,
      authorName: "Mayor Cat",
      authorSpecies: "mayor_cat",
      textKey: "sublevel.unlocked_towertalk",
      params: { name: spec.name, floor: spec.floorIndex },
      timestampMs: Date.now(),
      read: false,
      floorIndex: spec.floorIndex,
    });

    this.notifySubLevelOrVipTried();
    this.emit("floorAdded", floor);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return floor;
  }

  public triggerHotSpringHarmonyBoost(): void {
    if (!this.hasSubLevel("sub_hotspring")) return;
    if (!this.state.subLevels) return;
    this.state.subLevels.hotSpringHarmonyUntilMs = Date.now() + HOTSPRING_HARMONY_DURATION_MS;
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
  }

  /**
   * Combined global sales multiplier from Step 14 Rooftop & Sub-Levels:
   * - String Lights (rooftop): +5% Coins at Night
   * - Geothermal Hot Spring (F-3): +10% tower morale Coins
   * - Underground Jazz Cellar (F-4): +25% Golden Hour / Night sales
   */
  public getWorldSalesMultiplier(): number {
    let mult = 1.0;
    const sky = SkyWeatherSystem.getInstance().getSkyPhase();
    if (this.hasRooftopProp("roof_lights") && sky === "night") {
      mult *= 1.05;
    }
    if (this.hasSubLevel("sub_hotspring")) {
      mult *= 1.1;
    }
    if (this.hasSubLevel("sub_jazz") && (sky === "golden" || sky === "night")) {
      mult *= 1.25;
    }
    return mult;
  }

  public canClaimVaultDaily(todayStr = getLocalDateStr()): boolean {
    if (!this.hasSubLevel("sub_vault")) return false;
    return this.state.subLevels.vaultLastClaimDateStr !== todayStr;
  }

  /**
   * Floor -5 Lost & Found Vault daily YYYY-MM-DD cache:
   * Awards 3–5 Crystals + an unowned Pocket Item, Hat, or Decor.
   * Falls back strictly to 5 Crystals if all cosmetics & pocket items are owned.
   */
  public claimVaultDaily(todayStr = getLocalDateStr()): {
    crystals: number;
    bonusKind: "pocket_item" | "hat" | "decor" | "fallback";
    bonusId?: string;
    neighborName?: string;
  } | null {
    if (!this.canClaimVaultDaily(todayStr)) return null;
    this.state.subLevels.vaultLastClaimDateStr = todayStr;

    const unownedHats = ALL_HATS.filter(
      (h) => h !== "none" && !this.state.unlockedHats.includes(h),
    );
    const unownedDecor = ALL_DECOR.filter((d) => !this.state.unlockedDecor.includes(d));
    const pocketCandidate = this.state.neighbors.find((n) => n.pocketItems.length < 5);

    const pool: Array<"pocket_item" | "hat" | "decor"> = [];
    if (pocketCandidate) pool.push("pocket_item");
    if (unownedHats.length > 0) pool.push("hat");
    if (unownedDecor.length > 0) pool.push("decor");

    let crystals = 3 + Math.floor(Math.random() * 3); // 3..5
    let bonusKind: "pocket_item" | "hat" | "decor" | "fallback" = "fallback";
    let bonusId: string | undefined;
    let neighborName: string | undefined;

    if (pool.length === 0) {
      crystals = 5; // Exact fallback when all cosmetics & pocket items are owned
    } else {
      const chosen = pool[Math.floor(Math.random() * pool.length)];
      if (chosen === "pocket_item" && pocketCandidate) {
        const item = grantNextPocketItem(pocketCandidate);
        if (item) {
          bonusKind = "pocket_item";
          bonusId = item;
          neighborName = pocketCandidate.name;
        }
      } else if (chosen === "hat" && unownedHats.length > 0) {
        const hat = unownedHats[Math.floor(Math.random() * unownedHats.length)];
        this.state.unlockedHats.push(hat);
        bonusKind = "hat";
        bonusId = hat;
      } else if (chosen === "decor" && unownedDecor.length > 0) {
        const decor = unownedDecor[Math.floor(Math.random() * unownedDecor.length)];
        this.state.unlockedDecor.push(decor);
        bonusKind = "decor";
        bonusId = decor;
      }
    }

    this.addCrystals(crystals);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return { crystals, bonusKind, bonusId, neighborName };
  }

  // ===== Step 16 (v2.0): Themed Cabs, Apartment Companions & Wardrobe Milestones =====

  public getEquippedCabId(): CabId {
    return this.state.equippedCabId ?? "cab_default";
  }

  public unlockCab(cabId: CabId): boolean {
    if (!ALL_CABS.includes(cabId)) return false;
    if (this.state.unlockedCabs.includes(cabId)) return true;
    const spec = getCabVisualSpec(cabId);
    if (!this.spendCrystals(spec.unlockCostCrystals)) return false;
    this.state.unlockedCabs.push(cabId);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public equipCab(cabId: CabId): boolean {
    if (!ALL_CABS.includes(cabId)) return false;
    if (!this.state.unlockedCabs.includes(cabId)) return false;
    this.state.equippedCabId = cabId;
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public unlockCompanion(companionId: CompanionId): boolean {
    if (!ALL_COMPANIONS.includes(companionId)) return false;
    if (this.state.unlockedCompanions.includes(companionId)) return true;
    const spec = getCompanionVisualSpec(companionId);
    if (!spec) return false;
    if (!this.spendCoins(spec.unlockCostCoins)) return false;
    this.state.unlockedCompanions.push(companionId);
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public equipFloorCompanion(floorIndex: number, companionId: CompanionId | null): boolean {
    const floor = this.getFloor(floorIndex);
    if (!floor || floor.type !== "residential") return false;
    if (companionId !== null) {
      if (!ALL_COMPANIONS.includes(companionId)) return false;
      if (!this.state.unlockedCompanions.includes(companionId)) return false;
    }
    floor.companionId = companionId;
    for (const rId of floor.residentIds) {
      const n = this.getNeighbor(rId);
      if (n) n.companionId = companionId;
    }
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return true;
  }

  public claimCompanionPickup(floorIndex: number): { coins: number; crystal: number } | null {
    const floor = this.getFloor(floorIndex);
    if (!floor || floor.type !== "residential" || !floor.companionId) return null;
    if (Math.random() < 0.12) {
      this.addCrystals(1);
      return { coins: 0, crystal: 1 };
    }
    const coins = 5 + Math.floor(Math.random() * 11); // +5..15 Coins
    this.addCoins(coins);
    return { coins, crystal: 0 };
  }

  public getAlbumSpeciesCount(): number {
    return new Set(this.state.neighbors.map((n) => n.species)).size;
  }

  public checkCosmeticMilestoneUnlocks(): HatId[] {
    const maxHappy = this.state.neighbors.reduce((acc, n) => Math.max(acc, n.happinessLevel), 1);
    const albumCount = this.getAlbumSpeciesCount();
    const newlyUnlocked: HatId[] = [];
    for (const item of HAT_CATALOG) {
      if (item.id === "none" || this.state.unlockedHats.includes(item.id)) continue;
      const ms = item.unlockMilestone;
      if (!ms) continue;
      const earned =
        (ms.kind === "happiness" && maxHappy >= ms.level) ||
        (ms.kind === "album" && albumCount >= ms.speciesCount);
      if (earned) {
        this.state.unlockedHats.push(item.id);
        newlyUnlocked.push(item.id);
      }
    }
    if (newlyUnlocked.length > 0) {
      this.emit("stateChanged", this.state);
      this.saveManager.saveNow();
    }
    return newlyUnlocked;
  }

  /**
   * Step 17: Ensures a themed seasonal festival announcement exists on the Tower Bulletin.
   * Deduped by season textKey (unless `force` is true during QA preview switching if it's not the latest post).
   */
  public ensureSeasonalBulletinPost(season: SeasonId): void {
    const textKey = `bulletin.season.${season}`;
    if (this.state.towerTalk.some((p) => p.textKey === textKey)) return;
    this.addTowerTalkPost({
      id: `post_season_${season}_${Date.now()}`,
      authorName: "Mayor Cat",
      authorSpecies: "mayor_cat",
      textKey,
      timestampMs: Date.now(),
      read: false,
    });
    this.saveManager.saveNow();
  }

  public getTowerName(): string {
    return this.state.towerName?.trim() || "HAPPY HIGH-RISE";
  }

  public setTowerName(name: string): void {
    const clean = name.replace(/[\u0000-\u001F\u007F<>]/g, "").trim().slice(0, 24);
    this.state.towerName = clean || "HAPPY HIGH-RISE";
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
  }

  public getDistrictName(): string {
    return "Sunny Downtown";
  }

  public getCoupleCount(): number {
    const coupledIds = this.state.neighbors.filter((n) => n.relationshipStatus === "couple").length;
    return Math.floor(coupledIds / 2);
  }

  public getSouvenirStamps(): SouvenirStamp[] {
    return this.state.souvenirStamps ?? [];
  }

  /**
   * Step 18: Awards a Souvenir Stamp + tips + custom Tower Bulletin review when a ?guest= Tourist visits.
   */
  public awardSouvenirStamp(guest: TouristGuestPayload, floorName: string): SouvenirStamp {
    const stamps = [...(this.state.souvenirStamps ?? [])];
    const stamp: SouvenirStamp = {
      id: `stamp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      guestName: guest.name,
      species: guest.species,
      hatId: guest.hat,
      phrase: guest.phrase,
      floorName,
      visitedAtMs: Date.now(),
    };
    stamps.unshift(stamp);
    if (stamps.length > 32) stamps.length = 32;
    this.state.souvenirStamps = stamps;

    this.addCoins(150);
    this.addCrystals(2);
    this.addTowerTalkPost({
      id: `post_tourist_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      authorName: guest.name,
      authorSpecies: guest.species,
      customText: `"${guest.phrase}" — ★ ${floorName}`,
      timestampMs: Date.now(),
      read: false,
    });
    this.emit("stateChanged", this.state);
    this.saveManager.saveNow();
    return stamp;
  }
}

export interface ActiveProblemBubble {
  neighborId: string;
  floorIndex: number;
  problem: ProblemBubbleData;
}

export interface OfflineProgressResult {
  coinsEarned: BigNumber;
  finishedFloors: string[];
  elapsedSec: number;
  cappedSec: number;
  capped: boolean;
  depletedTiers: number;
  stockDepleted: boolean;
}
