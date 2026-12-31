import type { BigNumberJSON } from "./BigNumber";
import type { SupportedLanguage } from "../systems/I18n";

export type SpeciesId =
  | "cat_orange"
  | "shiba"
  | "frog_green"
  | "bear_brown"
  | "fox_red"
  | "penguin"
  | "capybara"
  | "rabbit_cream"
  | "otter"
  | "red_panda"
  | "owl"
  | "axolotl_pink";

export type VipType = "big_spender" | "level_mover" | "celebrity";

export type HatId =
  | "none"
  | "hat_chef"
  | "hat_beanie"
  | "hat_leaf"
  | "hat_crown"
  | "hat_beret"
  | "hat_frog_hood"
  | "hat_flower_crown"
  | "acc_round_glasses"
  | "hat_cat_ears"
  | "hat_sprout";

export type CompanionId =
  | "pet_duckling"
  | "pet_tabby_kitten"
  | "pet_tortoise"
  | "pet_paper_lantern";

export type CabId =
  | "cab_default"
  | "cab_glass_scenic"
  | "cab_gold_artdeco"
  | "cab_wooden_vintage";

export type DecorSlot = "wall" | "floor" | "accent";

export type DecorId =
  | "poster_retro"
  | "wall_clock"
  | "hanging_vines"
  | "double_bed"
  | "tatami_futon"
  | "woven_rug"
  | "floor_lamp"
  | "monstera_plant"
  | "record_player"
  | "sakura_bonsai"
  | "petal_garland"
  | "paper_lantern_string"
  | "shaved_ice_stand"
  | "pumpkin_stack"
  | "harvest_wreath"
  | "mini_pine_tree"
  | "cocoa_mug_display";

export type RadioStationId =
  | "rainy_rhodes"
  | "cafe_bossa"
  | "midnight_jazz"
  | "chiptune_arcade";

export type SeasonId = "spring" | "summer" | "autumn" | "winter";

export type CommercialCategory =
  | "food"
  | "service"
  | "recreation"
  | "retail"
  | "entertainment";

export type FloorType = "cargo_bay" | "lobby" | "residential" | CommercialCategory;

export type RelationshipStatus = "single" | "roommates" | "couple";

export type PersonalityId = "cheerful" | "cozy" | "curious" | "artsy" | "foodie" | "zen";

export type SnackId =
  | "snack_latte"
  | "snack_ramen"
  | "snack_donut"
  | "snack_matcha"
  | "snack_berry_tart";

export type PocketItemId =
  | "item_skateboard"
  | "item_comic"
  | "item_harmonica"
  | "item_handheld"
  | "item_sketchbook";

export type TasteTier = "favorite" | "like" | "dislike" | "worst";

export interface TasteProfile {
  favorite: SnackId;
  likes: [SnackId, SnackId];
  dislike: SnackId;
  worst: SnackId;
  /** Snacks already tasted so the UI reveals their reaction badge. */
  discovered?: SnackId[];
}

export interface ProblemBubbleData {
  kind: "orange" | "blue" | "pink";
  partnerNeighborId?: string;
  snackId?: SnackId;
  createdAtMs: number;
}

export interface NeighborData {
  id: string;
  name: string;
  species: SpeciesId;
  hatId: HatId;
  homeFloorIndex: number;
  workFloorIndex: number | null;
  workSlotIndex: number | null;
  dreamJobFloorId: string;
  dreamJobActive: boolean;
  /** Tracks whether the one-time +2 Crystals Dream Job bonus was already awarded. */
  dreamJobRewarded?: boolean;
  relationshipStatus: RelationshipStatus;
  partnerId: string | null;
  skills: Record<CommercialCategory, number>;
  /** Step 13A v1.5 social profile fields (schemaVersion 3) */
  personality: PersonalityId;
  tasteProfile: TasteProfile;
  happinessLevel: number;
  happinessXp: number;
  /** Permanent +5% work profit unlocked after tasting All-Time Favorite snack. */
  favoriteWorkBonus?: number;
  pocketItems: PocketItemId[];
  activeProblem: ProblemBubbleData | null;
  harmonyBoostUntilMs: number;
  /** Step 16 v2.0 assigned apartment companion */
  companionId?: CompanionId | null;
}

export interface StockTierData {
  tier: 1 | 2 | 3;
  name: string;
  restockCost: number;
  unitValue: number;
  maxQuantity: number;
  currentQuantity: number;
  restockDurationSec: number;
  restockRemainingSec: number;
  restocking: boolean;
  qualityMultiplier: number;
}

export interface FloorDecorState {
  wall: DecorId | null;
  floor: DecorId | null;
  accent: DecorId | null;
}

export interface FloorData {
  id: string;
  floorIndex: number;
  type: FloorType;
  name: string;
  spriteKey: string;
  /** Step 16 visual registry variant index (defaults to 0 for backward compatibility). */
  variantId?: number;
  residentIds: string[];
  workerIds: Array<string | null>;
  decor: FloorDecorState;
  /** Step 16 4th apartment companion slot (or awarded to Couples). */
  companionId?: CompanionId | null;
  stockTiers: StockTierData[];
  constructionRemainingSec: number;
  constructionTotalSec: number;
  hasManager: boolean;
  autoStockEnabled: boolean;
  level: number;
  coupleBonusActive: boolean;
}

export interface UserSettings {
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  language: SupportedLanguage;
  hapticsEnabled: boolean;
  reducedMotion: boolean;
  batterySaver30Fps: boolean;
  largeModalText: boolean;
  newsFlashEnabled: boolean;
  /** Step 17 Tower Radio station (defaults to rainy_rhodes). */
  radioStation?: RadioStationId;
  /** Step 17 QA preview override for Seasonal Festivals (null = auto local clock). */
  seasonPreview?: SeasonId | null;
}

export type MissionTargetType =
  | "deliver_passenger"
  | "restock_tier"
  | "build_floor"
  | "hire_worker"
  | "equip_hat"
  | "equip_decor";

export interface MissionData {
  id: string;
  titleKey: string;
  descKey: string;
  params?: Record<string, string | number>;
  targetType: MissionTargetType;
  targetCount: number;
  progress: number;
  rewardCoins: number;
  rewardCrystals: number;
  completed: boolean;
  claimed: boolean;
}

export interface AchievementData {
  id: string;
  titleKey: string;
  descKey: string;
  target: number;
  progress: number;
  rewardCrystals: number;
  unlocked: boolean;
  claimed: boolean;
}

export interface DailyLoginState {
  lastClaimDateStr: string | null; // local YYYY-MM-DD
  streakDay: number; // 1..7
}

export type SeekEventTheme = "hide_and_seek" | "special_delivery" | "towertalk_spotlight";

export const SEEK_EVENT_THEMES: readonly SeekEventTheme[] = [
  "hide_and_seek",
  "special_delivery",
  "towertalk_spotlight",
] as const;

export const SUBLEVEL_NAMES: readonly string[] = [
  "COZY CELLAR",
  "PANTRY VAULT",
  "CRAFT WORKSHOP",
] as const;

export function pickRandomSublevelName(): string {
  return SUBLEVEL_NAMES[Math.floor(Math.random() * SUBLEVEL_NAMES.length)];
}

export interface SeekBountyData {
  active: boolean;
  targetNeighborId: string | null;
  rewardCrystals: number;
  expiresAtMs: number;
  theme?: SeekEventTheme;
}

export interface TowerTalkPost {
  id: string;
  authorName: string;
  authorSpecies: SpeciesId | "mayor_cat";
  textKey?: string;
  customText?: string;
  params?: Record<string, string | number>;
  timestampMs: number;
  read: boolean;
  floorIndex?: number;
}

export interface SaveState {
  schemaVersion: number;
  savedAtMs: number;
  coins: BigNumberJSON;
  crystals: number;
  totalCoinsEarned: BigNumberJSON;
  elevatorSpeedLevel: number;
  elevatorDeliveries: number;
  minigamesCompleted: number;
  vipsDelivered: number;
  tutorialStep: number;
  tutorialCompleted: boolean;
  unlockedHats: HatId[];
  unlockedDecor: DecorId[];
  floors: FloorData[];
  neighbors: NeighborData[];
  settings: UserSettings;
  missions: MissionData[];
  achievements: AchievementData[];
  dailyLogin: DailyLoginState;
  seekBounty: SeekBountyData;
  towerTalk: TowerTalkPost[];
  unreadTowerTalkCount: number;
  snackPantry: Record<SnackId, number>;
  rooftop: RooftopState;
  subLevels: SubLevelState;
  /** Step 16 / v2.0 schemaVersion 4 fields */
  unlockedCompanions: CompanionId[];
  unlockedCabs: CabId[];
  equippedCabId: CabId;
  seenTips: string[];
  /** Step 18: Zero-server social & shareables (backward-compatible defaults) */
  souvenirStamps?: SouvenirStamp[];
  towerName?: string;
}

export type PhotoEmotionId = "none" | "sparkle" | "blush" | "music_notes" | "sleepy";

export interface TouristGuestPayload {
  name: string;
  species: SpeciesId;
  hat: HatId;
  companion: CompanionId | null;
  snack: SnackId;
  phrase: string;
}

export interface SouvenirStamp {
  id: string;
  guestName: string;
  species: SpeciesId;
  hatId: HatId;
  phrase: string;
  floorName: string;
  visitedAtMs: number;
}

export type RooftopPropId =
  | "roof_lights"
  | "roof_telescope"
  | "roof_koi_fountain"
  | "roof_greenhouse";

export type SubLevelId =
  | "sub_subway"
  | "sub_hotspring"
  | "sub_jazz"
  | "sub_vault";

export interface RooftopState {
  unlockedProps: RooftopPropId[];
}

export interface SubLevelState {
  unlockedSubLevels: SubLevelId[];
  vaultLastClaimDateStr: string | null;
  hotSpringHarmonyUntilMs: number;
}

export const ALL_ROOFTOP_PROPS: readonly RooftopPropId[] = [
  "roof_lights",
  "roof_telescope",
  "roof_koi_fountain",
  "roof_greenhouse",
] as const;

export const ALL_SUBLEVELS: readonly SubLevelId[] = [
  "sub_subway",
  "sub_hotspring",
  "sub_jazz",
  "sub_vault",
] as const;

export const ALL_PERSONALITIES: readonly PersonalityId[] = [
  "cheerful",
  "cozy",
  "curious",
  "artsy",
  "foodie",
  "zen",
] as const;

export const ALL_SNACKS: readonly SnackId[] = [
  "snack_latte",
  "snack_ramen",
  "snack_donut",
  "snack_matcha",
  "snack_berry_tart",
] as const;

export const ALL_POCKET_ITEMS: readonly PocketItemId[] = [
  "item_skateboard",
  "item_comic",
  "item_harmonica",
  "item_handheld",
  "item_sketchbook",
] as const;

export const ALL_SPECIES: readonly SpeciesId[] = [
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
] as const;

export const ALL_HATS: readonly HatId[] = [
  "none",
  "hat_chef",
  "hat_beanie",
  "hat_leaf",
  "hat_crown",
  "hat_beret",
  "hat_frog_hood",
  "hat_flower_crown",
  "acc_round_glasses",
  "hat_cat_ears",
  "hat_sprout",
] as const;

export const ALL_COMPANIONS: readonly CompanionId[] = [
  "pet_duckling",
  "pet_tabby_kitten",
  "pet_tortoise",
  "pet_paper_lantern",
] as const;

export const ALL_CABS: readonly CabId[] = [
  "cab_default",
  "cab_glass_scenic",
  "cab_gold_artdeco",
  "cab_wooden_vintage",
] as const;

export const ALL_DECOR: readonly DecorId[] = [
  "poster_retro",
  "wall_clock",
  "hanging_vines",
  "double_bed",
  "tatami_futon",
  "woven_rug",
  "floor_lamp",
  "monstera_plant",
  "record_player",
  // Step 17: Seasonal Festival decor
  "sakura_bonsai",
  "petal_garland",
  "paper_lantern_string",
  "shaved_ice_stand",
  "pumpkin_stack",
  "harvest_wreath",
  "mini_pine_tree",
  "cocoa_mug_display",
] as const;

export function createStarterAchievements(): AchievementData[] {
  return [
    {
      id: "ach_first_ride",
      titleKey: "ach.first_ride.title",
      descKey: "ach.first_ride.desc",
      target: 1,
      progress: 0,
      rewardCrystals: 2,
      unlocked: false,
      claimed: false,
    },
    {
      id: "ach_elevator_10",
      titleKey: "ach.elevator_10.title",
      descKey: "ach.elevator_10.desc",
      target: 10,
      progress: 0,
      rewardCrystals: 5,
      unlocked: false,
      claimed: false,
    },
    {
      id: "ach_tower_5",
      titleKey: "ach.tower_5.title",
      descKey: "ach.tower_5.desc",
      target: 5,
      progress: 2,
      rewardCrystals: 5,
      unlocked: false,
      claimed: false,
    },
    {
      id: "ach_neighbors_6",
      titleKey: "ach.neighbors_6.title",
      descKey: "ach.neighbors_6.desc",
      target: 6,
      progress: 2,
      rewardCrystals: 4,
      unlocked: false,
      claimed: false,
    },
    {
      id: "ach_minigame_5",
      titleKey: "ach.minigame_5.title",
      descKey: "ach.minigame_5.desc",
      target: 5,
      progress: 0,
      rewardCrystals: 4,
      unlocked: false,
      claimed: false,
    },
    {
      id: "ach_dream_job",
      titleKey: "ach.dream_job.title",
      descKey: "ach.dream_job.desc",
      target: 1,
      progress: 0,
      rewardCrystals: 3,
      unlocked: false,
      claimed: false,
    },
    {
      id: "ach_vip_3",
      titleKey: "ach.vip_3.title",
      descKey: "ach.vip_3.desc",
      target: 3,
      progress: 0,
      rewardCrystals: 6,
      unlocked: false,
      claimed: false,
    },
    {
      id: "ach_coins_10k",
      titleKey: "ach.coins_10k.title",
      descKey: "ach.coins_10k.desc",
      target: 10000,
      progress: 2500,
      rewardCrystals: 5,
      unlocked: false,
      claimed: false,
    },
  ];
}
