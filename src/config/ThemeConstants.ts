// Branding & Versioning
export const GAME_TITLE = "Happy High-Rise";
export const GAME_SHORT_TITLE = "High-Rise";
export const APP_VERSION = "v1.5.2";

// Persistence
export const SAVE_STORAGE_KEY = "happy_high_rise_save_v1";
export const SAVE_BACKUP_FILENAME = "happy-high-rise-save.json";

// Strict 9:16 Portrait Logical Resolution
export const VIEWPORT_W = 216;
export const VIEWPORT_H = 384;

// Tower Cross-Section Geometry (Zero Gap)
export const SHAFT_WIDTH = 36; // Left elevator shaft column (x: 0..36)
export const FLOOR_WIDTH = 180; // Right room column (x: 36..216)
export const HEADER_HEIGHT = 12;
export const ROOM_HEIGHT = 54;
export const SLAB_HEIGHT = 2;
export const FLOOR_HEIGHT = HEADER_HEIGHT + ROOM_HEIGHT + SLAB_HEIGHT; // 68
export const TOP_HUD_HEIGHT = 20;
export const BOTTOM_HUD_HEIGHT = 24;
export const NPC_FOOT_Y = 64;

// Global UI & Ink Palette
export const PALETTE = {
  hudNavy: "#141b2d",
  cyanBevel: "#4da6ff",
  goldHighlight: "#f7c948",
  emeraldButton: "#38b764",
  crimsonAlert: "#d93848",
  purpleModal: "#6b3fa0",
  inkOutline: "#1a1624",
} as const;

// Warm Floor Category Header Colors
export const FLOOR_HEADER_COLORS = {
  residential: "#5a9e6f", // Sage
  food: "#d97736", // Warm Orange
  service: "#4b7bb5", // Slate Blue
  recreation: "#3b9c9c", // Teal
  retail: "#8e5aa6", // Berry Purple
  entertainment: "#c74b7a", // Magenta
} as const;

export type FloorCategoryKey = keyof typeof FLOOR_HEADER_COLORS;

export const THEME = {
  title: GAME_TITLE,
  shortTitle: GAME_SHORT_TITLE,
  version: APP_VERSION,
  saveKey: SAVE_STORAGE_KEY,
  backupFilename: SAVE_BACKUP_FILENAME,
  viewport: {
    width: VIEWPORT_W,
    height: VIEWPORT_H,
  },
  layout: {
    shaftWidth: SHAFT_WIDTH,
    floorWidth: FLOOR_WIDTH,
    floorHeight: FLOOR_HEIGHT,
    headerHeight: HEADER_HEIGHT,
    roomHeight: ROOM_HEIGHT,
    slabHeight: SLAB_HEIGHT,
    topHudHeight: TOP_HUD_HEIGHT,
    bottomHudHeight: BOTTOM_HUD_HEIGHT,
    npcFootY: NPC_FOOT_Y,
  },
  palette: PALETTE,
  floorHeaders: FLOOR_HEADER_COLORS,
} as const;
