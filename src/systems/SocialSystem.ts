import {
  ALL_PERSONALITIES,
  ALL_POCKET_ITEMS,
  ALL_SNACKS,
  type NeighborData,
  type PersonalityId,
  type PocketItemId,
  type SnackId,
  type TasteProfile,
  type TasteTier,
} from "../models/GameTypes";

export interface SnackCatalogItem {
  id: SnackId;
  nameKey: string;
  costCoins: number;
  spritePath: string;
}

export interface PocketItemCatalogEntry {
  id: PocketItemId;
  nameKey: string;
  spritePath: string;
  animStyle: "glide" | "flip" | "bob" | "bounce" | "sway";
}

export const SNACK_CATALOG: readonly SnackCatalogItem[] = [
  {
    id: "snack_latte",
    nameKey: "snack.snack_latte",
    costCoins: 40,
    spritePath: "assets/sprites/social/snack_latte.png",
  },
  {
    id: "snack_ramen",
    nameKey: "snack.snack_ramen",
    costCoins: 65,
    spritePath: "assets/sprites/social/snack_ramen.png",
  },
  {
    id: "snack_donut",
    nameKey: "snack.snack_donut",
    costCoins: 45,
    spritePath: "assets/sprites/social/snack_donut.png",
  },
  {
    id: "snack_matcha",
    nameKey: "snack.snack_matcha",
    costCoins: 55,
    spritePath: "assets/sprites/social/snack_matcha.png",
  },
  {
    id: "snack_berry_tart",
    nameKey: "snack.snack_berry_tart",
    costCoins: 75,
    spritePath: "assets/sprites/social/snack_berry_tart.png",
  },
] as const;

export const POCKET_ITEM_CATALOG: readonly PocketItemCatalogEntry[] = [
  {
    id: "item_skateboard",
    nameKey: "pocket.item_skateboard",
    spritePath: "assets/sprites/social/item_skateboard.png",
    animStyle: "glide",
  },
  {
    id: "item_comic",
    nameKey: "pocket.item_comic",
    spritePath: "assets/sprites/social/item_comic.png",
    animStyle: "flip",
  },
  {
    id: "item_harmonica",
    nameKey: "pocket.item_harmonica",
    spritePath: "assets/sprites/social/item_harmonica.png",
    animStyle: "bob",
  },
  {
    id: "item_handheld",
    nameKey: "pocket.item_handheld",
    spritePath: "assets/sprites/social/item_handheld.png",
    animStyle: "bounce",
  },
  {
    id: "item_sketchbook",
    nameKey: "pocket.item_sketchbook",
    spritePath: "assets/sprites/social/item_sketchbook.png",
    animStyle: "sway",
  },
] as const;

export const HAPPINESS_MAX_LEVEL = 10;
export const HAPPINESS_MILESTONE_LEVELS: readonly number[] = [3, 6, 10] as const;
export const FAVORITE_SNACK_WORK_BONUS = 0.05; // Permanent +5% work profit
export const LIKE_SNACK_XP = 35;

export function getSnackCatalogItem(id: SnackId): SnackCatalogItem {
  return SNACK_CATALOG.find((s) => s.id === id) ?? SNACK_CATALOG[0];
}

export function getPocketItemCatalogEntry(id: PocketItemId): PocketItemCatalogEntry {
  return POCKET_ITEM_CATALOG.find((p) => p.id === id) ?? POCKET_ITEM_CATALOG[0];
}

export function createEmptySnackPantry(): Record<SnackId, number> {
  return {
    snack_latte: 0,
    snack_ramen: 0,
    snack_donut: 0,
    snack_matcha: 0,
    snack_berry_tart: 0,
  };
}

/** Deterministic FNV-1a 32-bit string hash for stable migrations & compatibility scores. */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Deterministic mulberry32 PRNG derived from a 32-bit seed. */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickPersonality(seed: string): PersonalityId {
  return ALL_PERSONALITIES[hashString(`personality:${seed}`) % ALL_PERSONALITIES.length];
}

/**
 * Deterministically partitions ALL 5 snacks with zero overlap:
 * 1 favorite, 2 likes, 1 dislike, 1 worst.
 */
export function generateTasteProfile(seed: string): TasteProfile {
  const rng = makeRng(hashString(`taste:${seed}`));
  const pool: SnackId[] = [...ALL_SNACKS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return {
    favorite: pool[0],
    likes: [pool[1], pool[2]],
    dislike: pool[3],
    worst: pool[4],
    discovered: [],
  };
}

/** Strict validator ensuring all 5 snacks appear exactly once with zero overlap. */
export function isValidTasteProfile(raw: unknown): raw is TasteProfile {
  if (!raw || typeof raw !== "object") return false;
  const p = raw as Partial<TasteProfile>;
  if (!p.favorite || !Array.isArray(p.likes) || p.likes.length !== 2 || !p.dislike || !p.worst) {
    return false;
  }
  const all: unknown[] = [p.favorite, p.likes[0], p.likes[1], p.dislike, p.worst];
  const unique = new Set(all);
  if (unique.size !== ALL_SNACKS.length) return false;
  for (const s of ALL_SNACKS) {
    if (!unique.has(s)) return false;
  }
  return true;
}

/**
 * Backwards-compatible sanitizer/migrator ensuring every NeighborData has valid v1.5 social fields.
 */
export function ensureNeighborSocialFields(raw: NeighborData): NeighborData {
  const seed = raw.id || `${raw.species}_${raw.name}`;
  const personality = ALL_PERSONALITIES.includes(raw.personality)
    ? raw.personality
    : pickPersonality(seed);

  let tasteProfile: TasteProfile;
  if (isValidTasteProfile(raw.tasteProfile)) {
    const discovered = Array.isArray(raw.tasteProfile.discovered)
      ? Array.from(
          new Set(
            raw.tasteProfile.discovered.filter((s): s is SnackId =>
              ALL_SNACKS.includes(s),
            ),
          ),
        )
      : [];
    tasteProfile = {
      favorite: raw.tasteProfile.favorite,
      likes: [raw.tasteProfile.likes[0], raw.tasteProfile.likes[1]],
      dislike: raw.tasteProfile.dislike,
      worst: raw.tasteProfile.worst,
      discovered,
    };
  } else {
    tasteProfile = generateTasteProfile(seed);
  }

  const happinessLevel =
    typeof raw.happinessLevel === "number" && Number.isFinite(raw.happinessLevel)
      ? Math.max(1, Math.min(HAPPINESS_MAX_LEVEL, Math.floor(raw.happinessLevel)))
      : 1;

  const happinessXp =
    typeof raw.happinessXp === "number" && Number.isFinite(raw.happinessXp) && raw.happinessXp >= 0
      ? Math.floor(raw.happinessXp)
      : 0;

  const pocketItems = Array.isArray(raw.pocketItems)
    ? Array.from(
        new Set(
          raw.pocketItems.filter((item): item is PocketItemId =>
            ALL_POCKET_ITEMS.includes(item),
          ),
        ),
      )
    : [];

  const favoriteWorkBonus =
    typeof raw.favoriteWorkBonus === "number" && Number.isFinite(raw.favoriteWorkBonus)
      ? Math.max(0, raw.favoriteWorkBonus)
      : tasteProfile.discovered?.includes(tasteProfile.favorite)
        ? FAVORITE_SNACK_WORK_BONUS
        : 0;

  const harmonyBoostUntilMs =
    typeof raw.harmonyBoostUntilMs === "number" && Number.isFinite(raw.harmonyBoostUntilMs)
      ? Math.max(0, raw.harmonyBoostUntilMs)
      : 0;

  return {
    ...raw,
    personality,
    tasteProfile,
    happinessLevel,
    happinessXp,
    favoriteWorkBonus,
    pocketItems,
    activeProblem: raw.activeProblem ?? null,
    harmonyBoostUntilMs,
  };
}

export function xpForNextHappinessLevel(level: number): number {
  return 25 + Math.max(1, level) * 25;
}

export function getTasteTier(profile: TasteProfile, snackId: SnackId): TasteTier {
  if (profile.favorite === snackId) return "favorite";
  if (profile.likes[0] === snackId || profile.likes[1] === snackId) return "like";
  if (profile.dislike === snackId) return "dislike";
  return "worst";
}

export function isSnackDiscovered(profile: TasteProfile, snackId: SnackId): boolean {
  return Boolean(profile.discovered?.includes(snackId));
}

/**
 * Grants the next unowned pocket item to `neighbor` (deterministic order based on neighbor ID).
 * Returns the newly gifted item ID, or null if all 5 pocket items are already owned.
 */
export function grantNextPocketItem(neighbor: NeighborData): PocketItemId | null {
  const unowned = ALL_POCKET_ITEMS.filter((id) => !neighbor.pocketItems.includes(id));
  if (unowned.length === 0) return null;
  const pickIdx = hashString(`pocket:${neighbor.id}:${neighbor.pocketItems.length}`) % unowned.length;
  const item = unowned[pickIdx];
  neighbor.pocketItems.push(item);
  return item;
}

export interface FeedSnackOutcome {
  neighborId: string;
  neighborName: string;
  snackId: SnackId;
  tier: TasteTier;
  xpGained: number;
  levelsGained: number;
  unlockedFavoriteBonus: boolean;
  giftedItems: PocketItemId[];
  quoteKey: string;
  firstDiscovery: boolean;
}

/**
 * Applies snack feeding rules directly to `neighbor`:
 * - Favorite: +2 Happiness levels, permanent +5% work profit, 2s rainbow celebration, TowerTalk flag
 * - Like: +35 Happiness XP (can level up)
 * - Dislike / Worst: ZERO penalty, funny wobble + quote
 * Crossing Happiness Level 3, 6, or 10 automatically gifts a pocket item!
 */
export function applySnackFeeding(
  neighbor: NeighborData,
  snackId: SnackId,
  xpMultiplier = 1.0,
): FeedSnackOutcome {
  if (!neighbor.tasteProfile.discovered) {
    neighbor.tasteProfile.discovered = [];
  }
  const firstDiscovery = !neighbor.tasteProfile.discovered.includes(snackId);
  if (firstDiscovery) {
    neighbor.tasteProfile.discovered.push(snackId);
  }

  const tier = getTasteTier(neighbor.tasteProfile, snackId);
  const startLevel = neighbor.happinessLevel;
  let xpGained = 0;
  let levelsGained = 0;
  let unlockedFavoriteBonus = false;
  const giftedItems: PocketItemId[] = [];

  const checkMilestones = (fromLv: number, toLv: number) => {
    for (const milestone of HAPPINESS_MILESTONE_LEVELS) {
      if (fromLv < milestone && toLv >= milestone) {
        const item = grantNextPocketItem(neighbor);
        if (item) giftedItems.push(item);
      }
    }
  };

  if (tier === "favorite") {
    const nextLv = Math.min(HAPPINESS_MAX_LEVEL, neighbor.happinessLevel + 2);
    levelsGained = Math.max(0, nextLv - startLevel);
    neighbor.happinessLevel = nextLv;
    if (neighbor.happinessLevel >= HAPPINESS_MAX_LEVEL) {
      neighbor.happinessXp = 0;
    }
    if ((neighbor.favoriteWorkBonus ?? 0) < FAVORITE_SNACK_WORK_BONUS) {
      neighbor.favoriteWorkBonus = FAVORITE_SNACK_WORK_BONUS;
      unlockedFavoriteBonus = true;
    }
    checkMilestones(startLevel, neighbor.happinessLevel);
  } else if (tier === "like") {
    xpGained = Math.round(LIKE_SNACK_XP * Math.max(1, xpMultiplier));
    if (neighbor.happinessLevel < HAPPINESS_MAX_LEVEL) {
      neighbor.happinessXp += xpGained;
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
      checkMilestones(startLevel, neighbor.happinessLevel);
    }
  }
  // Dislike & Worst: STRICTLY zero penalty!

  const quoteKey = `quote.${tier}`;
  return {
    neighborId: neighbor.id,
    neighborName: neighbor.name,
    snackId,
    tier,
    xpGained,
    levelsGained,
    unlockedFavoriteBonus,
    giftedItems,
    quoteKey,
    firstDiscovery,
  };
}

const PERSONALITY_SYNERGY: Record<string, number> = {
  "cheerful+cozy": 12,
  "cheerful+foodie": 14,
  "cheerful+curious": 10,
  "cozy+zen": 16,
  "cozy+foodie": 14,
  "artsy+curious": 15,
  "artsy+zen": 12,
  "foodie+curious": 10,
  "cheerful+cheerful": 8,
  "cozy+cozy": 12,
  "artsy+artsy": 10,
  "foodie+foodie": 15,
  "zen+zen": 13,
  "curious+curious": 11,
};

function getPersonalityBonus(a: PersonalityId, b: PersonalityId): number {
  const pair = [a, b].sort().join("+");
  return PERSONALITY_SYNERGY[pair] ?? 4;
}

export interface CompatibilityResult {
  score: number; // Strictly deterministic 1..100
  tierKey: string;
  blurbKey: string;
  sharedLikes: SnackId[];
  sameHome: boolean;
  sameWork: boolean;
  alreadyCouple: boolean;
}

/**
 * Deterministic, symmetric 1–100% compatibility tester for any two Neighbors.
 */
export function computeCompatibility(a: NeighborData, b: NeighborData): CompatibilityResult {
  const [first, second] = a.id <= b.id ? [a, b] : [b, a];
  const baseHash = hashString(`compat:${first.id}:${second.id}`);
  // Stable base between 34 and 72
  let score = 34 + (baseHash % 39);

  // Personality synergy
  score += getPersonalityBonus(first.personality, second.personality);

  // Shared favorite & liked snacks
  const sharedLikes: SnackId[] = [];
  const firstPos = new Set<SnackId>([first.tasteProfile.favorite, ...first.tasteProfile.likes]);
  const secondPos = new Set<SnackId>([second.tasteProfile.favorite, ...second.tasteProfile.likes]);
  for (const snack of ALL_SNACKS) {
    if (firstPos.has(snack) && secondPos.has(snack)) {
      sharedLikes.push(snack);
      score += 4;
    }
  }
  if (first.tasteProfile.favorite === second.tasteProfile.favorite) {
    score += 10;
  }
  if (first.tasteProfile.worst === second.tasteProfile.favorite || second.tasteProfile.worst === first.tasteProfile.favorite) {
    score -= 10;
  }

  const sameHome = first.homeFloorIndex === second.homeFloorIndex;
  const sameWork =
    first.workFloorIndex !== null && first.workFloorIndex === second.workFloorIndex;
  const alreadyCouple =
    first.relationshipStatus === "couple" && first.partnerId === second.id;

  if (sameHome) score += 5;
  if (sameWork) score += 6;
  if (alreadyCouple) score += 12;

  score = Math.max(1, Math.min(100, Math.round(score)));

  let tierKey = "compat.tier_opposites";
  let blurbKey = "compat.blurb_opposites";
  if (score >= 88) {
    tierKey = "compat.tier_soulmates";
    blurbKey = "compat.blurb_soulmates";
  } else if (score >= 70) {
    tierKey = "compat.tier_great";
    blurbKey = "compat.blurb_great";
  } else if (score >= 50) {
    tierKey = "compat.tier_cozy";
    blurbKey = "compat.blurb_cozy";
  } else if (score >= 30) {
    tierKey = "compat.tier_quirky";
    blurbKey = "compat.blurb_quirky";
  }

  return {
    score,
    tierKey,
    blurbKey,
    sharedLikes,
    sameHome,
    sameWork,
    alreadyCouple,
  };
}
