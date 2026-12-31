import { DECOR_ANCHORS, getDecorCatalogItem } from "../config/CosmeticCatalog";
import { FLOOR_HEIGHT, FLOOR_WIDTH, HEADER_HEIGHT, NPC_FOOT_Y, ROOM_HEIGHT, SHAFT_WIDTH } from "../config/ThemeConstants";
import { getAccessoryOffsetY, getCompanionVisualSpec } from "../data/visualCatalog";
import { RooftopView } from "../core/RooftopView";
import type { AssetLoader } from "../engine/AssetLoader";
import { FloorRenderer } from "../floors/FloorRenderer";
import type { FloorData, NeighborData, PhotoEmotionId } from "../models/GameTypes";
import { GameManager } from "./GameManager";
import { getLocalDateStr } from "./SubLevelSystem";
import { SkyWeatherSystem } from "./SkyWeatherSystem";

export interface ExportedPngResult {
  canvas: HTMLCanvasElement;
  dataUrl: string;
  width: number;
  height: number;
}

const SKY_BAND_PALETTES = {
  sunrise: ["#5b4b8a", "#c9748b", "#f2a97e", "#fbd9a0"],
  day: ["#4d7bb5", "#6ca0d9", "#98ccf5", "#c8e6fb"],
  golden: ["#6a4c7a", "#b86464", "#e3914f", "#f7cc78"],
  night: ["#161b33", "#232c52", "#313f6e", "#46588c"],
} as const;

function drawSpritePixel(
  ctx: CanvasRenderingContext2D,
  assets: AssetLoader,
  key: string,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  assets.drawSprite(ctx, key, Math.round(x), Math.round(y), w, h);
}

function drawNeighborOnCanvas(
  ctx: CanvasRenderingContext2D,
  assets: AssetLoader,
  n: Pick<NeighborData, "species" | "hatId">,
  footX: number,
  footY: number,
): void {
  const dx = Math.round(footX - 8);
  const dy = Math.round(footY - 22);
  assets.drawSprite(ctx, n.species, dx, dy, 16, 22);
  if (n.hatId && n.hatId !== "none") {
    const offY = getAccessoryOffsetY(n.species, n.hatId);
    assets.drawSprite(ctx, n.hatId, dx + 1, dy + offY, 14, 10);
  }
}

/**
 * Draws crisp pixel-art emotion overlays around/above a Photo Booth subject.
 */
export function drawPixelEmotion(
  ctx: CanvasRenderingContext2D,
  emotion: PhotoEmotionId,
  cx: number,
  topY: number,
): void {
  if (emotion === "none") return;
  const x = Math.round(cx);
  const y = Math.round(topY);

  if (emotion === "sparkle") {
    const drawStar = (sx: number, sy: number, col: string) => {
      ctx.fillStyle = col;
      ctx.fillRect(sx, sy - 2, 1, 5);
      ctx.fillRect(sx - 2, sy, 5, 1);
      ctx.fillStyle = "#fff6e5";
      ctx.fillRect(sx, sy, 1, 1);
    };
    drawStar(x - 7, y - 2, "#f7c948");
    drawStar(x + 7, y - 5, "#ffe88f");
    ctx.fillStyle = "#ffd1e0";
    ctx.fillRect(x + 2, y - 9, 1, 1);
    ctx.fillRect(x - 10, y - 6, 1, 1);
  } else if (emotion === "blush") {
    // Rosy cheek pixels + tiny pixel heart overhead
    ctx.fillStyle = "#e3749e";
    ctx.fillRect(x - 5, y + 12, 2, 1);
    ctx.fillRect(x + 3, y + 12, 2, 1);
    ctx.fillStyle = "#1a1624";
    ctx.fillRect(x - 2, y - 7, 2, 1);
    ctx.fillRect(x + 1, y - 7, 2, 1);
    ctx.fillRect(x - 3, y - 6, 7, 3);
    ctx.fillRect(x - 2, y - 3, 5, 1);
    ctx.fillRect(x - 1, y - 2, 3, 1);
    ctx.fillRect(x, y - 1, 1, 1);
    ctx.fillStyle = "#e3749e";
    ctx.fillRect(x - 2, y - 6, 2, 2);
    ctx.fillRect(x + 1, y - 6, 2, 2);
    ctx.fillRect(x - 1, y - 5, 3, 2);
    ctx.fillRect(x, y - 3, 1, 1);
  } else if (emotion === "music_notes") {
    ctx.fillStyle = "#1a1624";
    ctx.fillRect(x + 5, y - 8, 2, 6);
    ctx.fillRect(x + 6, y - 8, 3, 2);
    ctx.fillRect(x + 3, y - 3, 3, 2);
    ctx.fillStyle = "#f7c948";
    ctx.fillRect(x + 6, y - 7, 1, 4);
    ctx.fillRect(x + 6, y - 7, 2, 1);
    ctx.fillRect(x + 4, y - 2, 1, 1);
    ctx.fillStyle = "#7ed1c8";
    ctx.fillRect(x - 8, y - 6, 1, 4);
    ctx.fillRect(x - 8, y - 6, 2, 1);
    ctx.fillRect(x - 9, y - 3, 2, 1);
  } else if (emotion === "sleepy") {
    const drawZ = (zx: number, zy: number, sz: number, col: string) => {
      ctx.fillStyle = "#1a1624";
      ctx.fillRect(zx - 1, zy - 1, sz + 2, sz + 2);
      ctx.fillStyle = col;
      ctx.fillRect(zx, zy, sz, 1);
      ctx.fillRect(zx, zy + sz - 1, sz, 1);
      for (let i = 0; i < sz; i++) {
        ctx.fillRect(zx + (sz - 1 - i), zy + i, 1, 1);
      }
    };
    drawZ(x + 4, y - 3, 3, "#9ed4ff");
    drawZ(x + 8, y - 8, 4, "#fff6e5");
  }
}

function drawAirmailBorder(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  borderPx: number,
): void {
  const stripeLen = 14;
  const gap = 8;
  for (let x = 0; x < w; x += stripeLen + gap) {
    ctx.fillStyle = ((x / (stripeLen + gap)) | 0) % 2 === 0 ? "#c9522e" : "#4b7bb5";
    ctx.fillRect(x, 4, Math.min(stripeLen, w - x), borderPx);
    ctx.fillRect(x, h - 4 - borderPx, Math.min(stripeLen, w - x), borderPx);
  }
  for (let y = 0; y < h; y += stripeLen + gap) {
    ctx.fillStyle = ((y / (stripeLen + gap)) | 0) % 2 === 0 ? "#4b7bb5" : "#c9522e";
    ctx.fillRect(4, y, borderPx, Math.min(stripeLen, h - y));
    ctx.fillRect(w - 4 - borderPx, y, borderPx, Math.min(stripeLen, h - y));
  }
}

function drawPostageStamp(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  // Perforated vintage pixel stamp
  ctx.fillStyle = "#fff6e5";
  ctx.fillRect(x, y, 36, 42);
  ctx.strokeStyle = "#7a4b2a";
  ctx.lineWidth = 2;
  ctx.strokeRect(x + 1, y + 1, 34, 40);
  // Perforation dots
  ctx.fillStyle = "#f5ebd6";
  for (let i = 4; i < 34; i += 6) {
    ctx.fillRect(x + i, y - 1, 2, 2);
    ctx.fillRect(x + i, y + 41, 2, 2);
  }
  // Tiny stamp sky + tower silhouette
  ctx.fillStyle = "#6ca0d9";
  ctx.fillRect(x + 4, y + 4, 28, 24);
  ctx.fillStyle = "#e0aa2b";
  ctx.fillRect(x + 13, y + 9, 10, 19);
  ctx.fillStyle = "#1a1624";
  ctx.fillRect(x + 15, y + 12, 2, 2);
  ctx.fillRect(x + 19, y + 12, 2, 2);
  ctx.fillRect(x + 15, y + 17, 2, 2);
  ctx.fillRect(x + 19, y + 17, 2, 2);
  ctx.fillStyle = "#2b1b12";
  ctx.font = "bold 7px monospace";
  ctx.textAlign = "center";
  ctx.fillText("HHR", x + 18, y + 36);

  // Circular wavy postmark overlapping left edge
  ctx.save();
  ctx.strokeStyle = "rgba(74, 46, 27, 0.55)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(x - 6, y + 22, 13, 0, Math.PI * 2);
  ctx.stroke();
  for (let line = 0; line < 3; line++) {
    ctx.beginPath();
    const ly = y + 16 + line * 6;
    ctx.moveTo(x - 28, ly);
    ctx.lineTo(x - 16, ly - 2);
    ctx.lineTo(x - 6, ly + 2);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Step 18: Stitches the entire Happy High-Rise vertically from deepest Sub-Level
 * up through the Living Rooftop Terrace into a framed vintage pixel postcard PNG.
 */
export function renderTowerPostcard(assets: AssetLoader, towerNameOverride?: string): ExportedPngResult {
  const gm = GameManager.getInstance();
  const state = gm.getState();
  const floors = [...state.floors].sort((a, b) => b.floorIndex - a.floorIndex); // top -> bottom
  const minFloor = gm.getMinFloorIndex();
  const maxFloor = gm.getMaxFloorIndex();
  const sky = SkyWeatherSystem.getInstance();
  const phase = sky.getSkyPhase();
  const season = sky.getSeason();
  const bands = SKY_BAND_PALETTES[phase];

  const logicalW = SHAFT_WIDTH + FLOOR_WIDTH; // 216
  const skyHeaderH = 26;
  const roofH = FLOOR_HEIGHT; // 68
  const totalFloorsSpan = maxFloor - minFloor + 1;
  const towerH = skyHeaderH + roofH + totalFloorsSpan * FLOOR_HEIGHT;

  // Build crisp 1x stitched tower canvas first
  const raw = document.createElement("canvas");
  raw.width = logicalW;
  raw.height = towerH;
  const rctx = raw.getContext("2d")!;
  rctx.imageSmoothingEnabled = false;

  // Skybox backdrop
  const bandH = Math.ceil(towerH / 4);
  for (let i = 0; i < 4; i++) {
    rctx.fillStyle = bands[i];
    rctx.fillRect(0, i * bandH, logicalW, bandH + 1);
  }
  // Stars on night/sunrise/golden
  if (phase !== "day") {
    rctx.fillStyle = "#fff6e5";
    for (const [sx, sy] of [[52, 8], [88, 15], [134, 6], [176, 12], [198, 22], [68, 32], [156, 28]]) {
      rctx.fillRect(sx, sy, 1, 1);
    }
  }
  // Summer Night fireworks mini-burst in postcard sky
  if (season === "summer" && phase === "night") {
    for (const [fx, fy, col] of [[68, 14, "#ffd870"], [168, 18, "#f5a4c2"]] as const) {
      rctx.fillStyle = col;
      for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        rctx.fillRect(Math.round(fx + Math.cos(ang) * 7), Math.round(fy + Math.sin(ang) * 7), 1, 1);
      }
      rctx.fillStyle = "#fff6e5";
      rctx.fillRect(fx, fy, 1, 1);
    }
  }

  // Scratch 1-floor canvas so FloorRenderer & RooftopView pass their internal visibility checks
  const slice = document.createElement("canvas");
  slice.width = logicalW;
  slice.height = FLOOR_HEIGHT;
  const sctx = slice.getContext("2d")!;
  sctx.imageSmoothingEnabled = false;

  const floorRenderer = new FloorRenderer(assets);
  const rooftopView = new RooftopView(assets);

  // Rooftop Terrace at top
  sctx.clearRect(0, 0, logicalW, FLOOR_HEIGHT);
  floorRenderer.renderShaftSegment(sctx, maxFloor + 1, 0, false);
  rooftopView.render(sctx, 0, true, false);
  rctx.drawImage(slice, 0, skyHeaderH);

  // Cornice cap directly beneath Rooftop
  const corniceY = skyHeaderH + roofH;
  rctx.fillStyle = "#1a1624";
  rctx.fillRect(SHAFT_WIDTH, corniceY - 4, FLOOR_WIDTH, 4);
  rctx.fillStyle = "#4c4257";
  rctx.fillRect(SHAFT_WIDTH, corniceY - 3, FLOOR_WIDTH, 2);

  // Every built floor + sub-level from top down
  for (let idx = maxFloor; idx >= minFloor; idx--) {
    const destY = skyHeaderH + roofH + (maxFloor - idx) * FLOOR_HEIGHT;
    const floorData = floors.find((f) => f.floorIndex === idx);
    sctx.clearRect(0, 0, logicalW, FLOOR_HEIGHT);
    floorRenderer.renderShaftSegment(sctx, idx, 0, true);
    if (floorData) {
      floorRenderer.renderFloor(sctx, floorData, 0, false);
      // Draw residents / workers standing inside the floor
      const occupants =
        floorData.type === "residential"
          ? floorData.residentIds
              .map((id) => gm.getNeighbor(id))
              .filter((n): n is NeighborData => Boolean(n))
          : floorData.workerIds
              .filter((id): id is string => id !== null)
              .map((id) => gm.getNeighbor(id))
              .filter((n): n is NeighborData => Boolean(n));
      occupants.slice(0, 4).forEach((n, i) => {
        const px = SHAFT_WIDTH + 38 + i * 32;
        drawNeighborOnCanvas(sctx, assets, n, px, NPC_FOOT_Y);
      });
      // Companion pet inside apartments
      if (floorData.type === "residential" && floorData.companionId) {
        const spec = getCompanionVisualSpec(floorData.companionId);
        if (spec) {
          const img = assets.getSprite(spec.spriteKey);
          if (img) {
            sctx.drawImage(img, 0, 0, 8, 8, SHAFT_WIDTH + 150, NPC_FOOT_Y - 8, 8, 8);
          }
        }
      }
      // Elevator cab parked at Lobby
      if (idx === 0) {
        drawSpritePixel(sctx, assets, state.equippedCabId, 3, 18, 30, 46);
      }
    }
    rctx.drawImage(slice, 0, destY);
  }

  // Seasonal particles sprinkled lightly across the stitched tower
  if (season === "spring" || season === "autumn" || season === "winter") {
    const pCount = Math.min(48, totalFloorsSpan * 8);
    for (let i = 0; i < pCount; i++) {
      const px = (i * 53 + 17) % logicalW;
      const py = (i * 71 + 11) % towerH;
      rctx.fillStyle =
        season === "spring"
          ? i % 2 === 0
            ? "#f5a4c2"
            : "#ffd1e0"
          : season === "autumn"
            ? i % 3 === 0
              ? "#d93848"
              : i % 3 === 1
                ? "#d97736"
                : "#e0aa2b"
            : "rgba(255,250,244,0.85)";
      rctx.fillRect(px, py, 2, 2);
    }
  }

  // Frame inside a vintage 2x-scaled postcard PNG
  const scale = 2;
  const imgW = logicalW * scale; // 432
  const imgH = towerH * scale;
  const padX = 28;
  const headerH = 56;
  const footerH = 74;
  const outW = imgW + padX * 2;
  const outH = headerH + imgH + footerH;

  const out = document.createElement("canvas");
  out.width = outW;
  out.height = outH;
  const ctx = out.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;

  // Vintage parchment body + airmail border
  ctx.fillStyle = "#f5ebd6";
  ctx.fillRect(0, 0, outW, outH);
  drawAirmailBorder(ctx, outW, outH, 7);
  ctx.strokeStyle = "#1a1624";
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, outW - 4, outH - 4);

  // Header typography
  const title = (towerNameOverride?.trim() || gm.getTowerName()).toUpperCase().slice(0, 24);
  ctx.fillStyle = "#4a2e1b";
  ctx.font = "bold 20px monospace";
  ctx.textAlign = "center";
  ctx.fillText(title, outW / 2, 34);
  ctx.fillStyle = "#7a4b2a";
  ctx.font = "bold 11px monospace";
  ctx.fillText(`GREETINGS FROM ${gm.getDistrictName().toUpperCase()}`, outW / 2, 48);

  // Inner oak/walnut photo mat around stitched tower
  ctx.fillStyle = "#7a4b2a";
  ctx.fillRect(padX - 4, headerH - 4, imgW + 8, imgH + 8);
  ctx.fillStyle = "#1a1624";
  ctx.fillRect(padX - 2, headerH - 2, imgW + 4, imgH + 4);
  ctx.drawImage(raw, 0, 0, logicalW, towerH, padX, headerH, imgW, imgH);

  // Footer metadata & vintage postage stamp
  const fy = headerH + imgH + 26;
  const floorCount = state.floors.filter((f) => f.floorIndex >= 1).length;
  const coupleCount = gm.getCoupleCount();
  const dateStr = getLocalDateStr();

  ctx.textAlign = "left";
  ctx.fillStyle = "#2b1b12";
  ctx.font = "bold 12px monospace";
  ctx.fillText(`${floorCount} FLOORS  •  ${coupleCount} COUPLES  •  ${state.neighbors.length} NEIGHBORS`, padX, fy);
  ctx.fillStyle = "#7a4b2a";
  ctx.font = "bold 11px monospace";
  ctx.fillText(`DISTRICT: ${gm.getDistrictName().toUpperCase()}   •   ${dateStr}`, padX, fy + 18);
  ctx.fillStyle = "#8a6d52";
  ctx.font = "10px monospace";
  ctx.fillText(`SKYLINE: ${season.toUpperCase()} ${phase.toUpperCase()}`, padX, fy + 33);

  drawPostageStamp(ctx, outW - padX - 38, headerH + imgH + 14);

  return {
    canvas: out,
    dataUrl: out.toDataURL("image/png"),
    width: outW,
    height: outH,
  };
}

export interface PhotoBoothOptions {
  assets: AssetLoader;
  /** "rooftop" or a floorIndex */
  location: "rooftop" | number;
  neighbors: NeighborData[];
  emotion: PhotoEmotionId;
  /** Export multiplier (1 for preview, 4 for crisp 4x nearest-neighbor PNG export) */
  exportScale?: number;
}

/**
 * Step 18: Renders the Neighbor Photo Booth scene onto a crisp nearest-neighbor canvas.
 * Supports up to 4 Neighbors on any unlocked floor OR the Living Rooftop Terrace.
 */
export function renderPhotoBoothCanvas(opts: PhotoBoothOptions): ExportedPngResult {
  const { assets, location, neighbors, emotion, exportScale = 4 } = opts;
  const gm = GameManager.getInstance();
  const sky = SkyWeatherSystem.getInstance();
  const phase = sky.getSkyPhase();
  const bands = SKY_BAND_PALETTES[phase];

  const logicalW = 180;
  const logicalH = location === "rooftop" ? 72 : 68;

  const base = document.createElement("canvas");
  base.width = logicalW;
  base.height = logicalH;
  const bctx = base.getContext("2d")!;
  bctx.imageSmoothingEnabled = false;

  // Sky backdrop behind windows or rooftop
  const bh = Math.ceil(logicalH / 4);
  for (let i = 0; i < 4; i++) {
    bctx.fillStyle = bands[i];
    bctx.fillRect(0, i * bh, logicalW, bh + 1);
  }
  if (phase !== "day") {
    bctx.fillStyle = "#fff6e5";
    for (const [sx, sy] of [[24, 9], [66, 14], [118, 8], [156, 16]]) {
      bctx.fillRect(sx, sy, 1, 1);
    }
  }

  if (location === "rooftop") {
    const unlocked = gm.getState().rooftop?.unlockedProps ?? [];
    assets.drawSprite(bctx, "rooftop_terrace", 0, 18, FLOOR_WIDTH, ROOM_HEIGHT);
    if (unlocked.includes("roof_lights")) {
      assets.drawSprite(bctx, "roof_lights", 18, 12, 144, 18);
    }
    if (unlocked.includes("roof_greenhouse")) {
      assets.drawSprite(bctx, "roof_greenhouse", 122, 22, 40, 32);
    }
    if (unlocked.includes("roof_telescope")) {
      assets.drawSprite(bctx, "roof_telescope", 48, 28, 18, 28);
    }
  } else {
    const floor = gm.getFloor(location) ?? gm.getFloor(0);
    if (floor) {
      const scratch = document.createElement("canvas");
      scratch.width = SHAFT_WIDTH + FLOOR_WIDTH;
      scratch.height = FLOOR_HEIGHT;
      const sctx = scratch.getContext("2d")!;
      sctx.imageSmoothingEnabled = false;
      const fr = new FloorRenderer(assets);
      fr.renderFloor(sctx, floor as FloorData, 0, false);
      bctx.drawImage(scratch, SHAFT_WIDTH, 0, FLOOR_WIDTH, FLOOR_HEIGHT, 0, 0, FLOOR_WIDTH, FLOOR_HEIGHT);

      // Ensure residential decor stays visible neatly behind group photo
      if (floor.type === "residential" && floor.decor.accent) {
        const item = getDecorCatalogItem(floor.decor.accent);
        if (item) {
          assets.drawSprite(
            bctx,
            item.id,
            Math.round(DECOR_ANCHORS.accent.x - item.width / 2),
            Math.round(HEADER_HEIGHT + DECOR_ANCHORS.accent.y - item.height),
            item.width,
            item.height,
          );
        }
      }
    }
  }

  // Place up to 4 selected Neighbors evenly across the room center with exact hat/glasses alignment
  const chosen = neighbors.slice(0, 4);
  const footY = location === "rooftop" ? 66 : NPC_FOOT_Y;
  const count = chosen.length;
  chosen.forEach((n, i) => {
    const spacing = count === 1 ? 0 : count === 2 ? 44 : count === 3 ? 34 : 28;
    const startX = logicalW / 2 - ((count - 1) * spacing) / 2;
    const fx = Math.round(startX + i * spacing);
    drawNeighborOnCanvas(bctx, assets, n, fx, footY);
    drawPixelEmotion(bctx, emotion, fx, footY - 22);
  });

  // Upscale with strict nearest-neighbor (exact 4x PNG export!)
  const out = document.createElement("canvas");
  out.width = logicalW * exportScale;
  out.height = logicalH * exportScale;
  const octx = out.getContext("2d")!;
  octx.imageSmoothingEnabled = false;
  octx.drawImage(base, 0, 0, logicalW, logicalH, 0, 0, out.width, out.height);

  return {
    canvas: out,
    dataUrl: out.toDataURL("image/png"),
    width: out.width,
    height: out.height,
  };
}

/**
 * Triggers Web Share API with PNG file when available, else downloads the PNG cleanly.
 */
export async function shareOrDownloadPng(
  canvas: HTMLCanvasElement,
  filename: string,
  title: string,
): Promise<"shared" | "downloaded"> {
  const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) {
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = filename;
    a.click();
    return "downloaded";
  }

  const file = new File([blob], filename, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  if (typeof nav.share === "function" && (!nav.canShare || nav.canShare({ files: [file] }))) {
    try {
      await nav.share({ title, files: [file] });
      return "shared";
    } catch {
      // User dismissed share sheet or browser rejected; fall back to direct download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}
