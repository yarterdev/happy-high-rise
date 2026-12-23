import "./style.css";
import {
  APP_VERSION,
  BOTTOM_HUD_HEIGHT,
  FLOOR_HEADER_COLORS,
  FLOOR_HEIGHT,
  FLOOR_WIDTH,
  GAME_TITLE,
  HEADER_HEIGHT,
  NPC_FOOT_Y,
  PALETTE,
  ROOM_HEIGHT,
  SHAFT_WIDTH,
  SLAB_HEIGHT,
  TOP_HUD_HEIGHT,
  VIEWPORT_H,
  VIEWPORT_W,
} from "./config/ThemeConstants";
import { Camera } from "./engine/Camera";
import { CanvasStage } from "./engine/CanvasStage";
import { ModalManager } from "./ui/ModalManager";

const appEl = document.querySelector<HTMLElement>("#app");
if (!appEl) {
  throw new Error("Missing #app container element.");
}

const stage = new CanvasStage(appEl);
const camera = new Camera();
const modalManager = new ModalManager(stage.modalRoot, {
  onCameraPauseChange: (paused) => camera.setPaused(paused),
  onAudioDuckChange: () => {
    // Wired to AudioManager in Step 3
  },
});

// Expose shell references strictly for Step 1 inspection without game loops
declare global {
  interface Window {
    __HHR_SHELL__?: {
      stage: CanvasStage;
      modalManager: ModalManager;
      camera: Camera;
    };
  }
}
window.__HHR_SHELL__ = { stage, modalManager, camera };

function r(value: number): number {
  return Math.round(value);
}

function drawTestGrid(ctx: CanvasRenderingContext2D): void {
  stage.disableSmoothing();

  // Base background
  ctx.fillStyle = PALETTE.inkOutline;
  ctx.fillRect(0, 0, VIEWPORT_W, VIEWPORT_H);

  // Subtle 12px alignment grid across full 216x384 viewport
  const gridStep = 12;
  ctx.fillStyle = "#22293e";
  for (let x = 0; x < VIEWPORT_W; x += gridStep) {
    ctx.fillRect(r(x), 0, 1, VIEWPORT_H);
  }
  for (let y = 0; y < VIEWPORT_H; y += gridStep) {
    ctx.fillRect(0, r(y), VIEWPORT_W, 1);
  }

  // Floor stack preview (5 full 68px floors fit inside 340px between HUD bars)
  const floorSamples: Array<{ name: string; color: string; indexLabel: string }> = [
    { name: "ENTERTAINMENT", color: FLOOR_HEADER_COLORS.entertainment, indexLabel: "F4" },
    { name: "RETAIL", color: FLOOR_HEADER_COLORS.retail, indexLabel: "F3" },
    { name: "RECREATION", color: FLOOR_HEADER_COLORS.recreation, indexLabel: "F2" },
    { name: "FOOD", color: FLOOR_HEADER_COLORS.food, indexLabel: "F1" },
    { name: "RESIDENTIAL", color: FLOOR_HEADER_COLORS.residential, indexLabel: "F0" },
  ];

  const playTop = TOP_HUD_HEIGHT; // 20
  const playBottom = VIEWPORT_H - BOTTOM_HUD_HEIGHT; // 360

  // 36px Left Elevator Shaft Zone (x: 0..36)
  ctx.fillStyle = "#1c2235";
  ctx.fillRect(0, r(playTop), r(SHAFT_WIDTH), r(playBottom - playTop));

  // Shaft rails & subtle pixel ticks
  ctx.fillStyle = "#313b5a";
  ctx.fillRect(4, r(playTop), 1, r(playBottom - playTop));
  ctx.fillRect(31, r(playTop), 1, r(playBottom - playTop));
  ctx.fillStyle = "#2a3350";
  for (let y = playTop + 6; y < playBottom; y += 10) {
    ctx.fillRect(r(17), r(y), 2, 4);
  }

  // Draw 180px Floor Zone (x: 36..216, zero gap)
  ctx.textBaseline = "middle";
  floorSamples.forEach((sample, idx) => {
    const fy = r(playTop + idx * FLOOR_HEIGHT);

    // Header bar (12px)
    ctx.fillStyle = sample.color;
    ctx.fillRect(r(SHAFT_WIDTH), fy, r(FLOOR_WIDTH), r(HEADER_HEIGHT));
    // Crisp top bevel highlight & bottom ink line
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(r(SHAFT_WIDTH), fy, r(FLOOR_WIDTH), 1);
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(r(SHAFT_WIDTH), r(fy + HEADER_HEIGHT - 1), r(FLOOR_WIDTH), 1);

    // Room interior (54px)
    const roomY = r(fy + HEADER_HEIGHT);
    ctx.fillStyle = idx % 2 === 0 ? "#242b40" : "#20273b";
    ctx.fillRect(r(SHAFT_WIDTH), roomY, r(FLOOR_WIDTH), r(ROOM_HEIGHT));

    // Inner 18x18 reference grid lines inside room
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    for (let gx = SHAFT_WIDTH + 18; gx < VIEWPORT_W; gx += 18) {
      ctx.fillRect(r(gx), roomY, 1, r(ROOM_HEIGHT));
    }
    for (let gy = roomY + 18; gy < roomY + ROOM_HEIGHT; gy += 18) {
      ctx.fillRect(r(SHAFT_WIDTH), r(gy), r(FLOOR_WIDTH), 1);
    }

    // NPC foot line marker at y = 64 within 68px floor
    ctx.fillStyle = "rgba(247, 201, 72, 0.35)";
    ctx.fillRect(r(SHAFT_WIDTH + 2), r(fy + NPC_FOOT_Y), r(FLOOR_WIDTH - 4), 1);

    // Floor divider slab (2px)
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillRect(r(SHAFT_WIDTH), r(fy + HEADER_HEIGHT + ROOM_HEIGHT), r(FLOOR_WIDTH), r(SLAB_HEIGHT));
    ctx.fillStyle = "#3a4568";
    ctx.fillRect(r(SHAFT_WIDTH), r(fy + HEADER_HEIGHT + ROOM_HEIGHT), r(FLOOR_WIDTH), 1);

    // Floor shaft badge
    ctx.font = '8px "HappyPixel", monospace';
    ctx.textAlign = "center";
    ctx.fillStyle = PALETTE.goldHighlight;
    ctx.fillText(sample.indexLabel, r(SHAFT_WIDTH / 2), r(fy + 34));

    // Floor header text
    ctx.textAlign = "left";
    ctx.fillStyle = "#fffaf0";
    ctx.fillText(sample.name, r(SHAFT_WIDTH + 5), r(fy + HEADER_HEIGHT / 2));

    ctx.textAlign = "right";
    ctx.fillStyle = PALETTE.inkOutline;
    ctx.fillText(`${FLOOR_WIDTH}x${ROOM_HEIGHT}`, r(VIEWPORT_W - 4), r(fy + HEADER_HEIGHT / 2));

    // Interior measurement label
    ctx.textAlign = "center";
    ctx.fillStyle = "#9aa7c7";
    ctx.fillText(
      idx === 0
        ? "SHAFT 36 + FLOOR 180 = 216"
        : idx === 1
          ? `HDR ${HEADER_HEIGHT} / RM ${ROOM_HEIGHT} / SLAB ${SLAB_HEIGHT}`
          : idx === 2
            ? `FLOOR HEIGHT: ${FLOOR_HEIGHT}px`
            : idx === 3
              ? `NPC FOOT Y: +${NPC_FOOT_Y}px`
              : "SERVICE SWATCH:",
      r(SHAFT_WIDTH + FLOOR_WIDTH / 2),
      r(roomY + ROOM_HEIGHT / 2 - (idx === 4 ? 6 : 0)),
    );

    if (idx === 4) {
      // Service swatch + palette test strip inside bottom floor cell
      ctx.fillStyle = FLOOR_HEADER_COLORS.service;
      ctx.fillRect(r(SHAFT_WIDTH + 60), r(roomY + 30), 60, 8);
      ctx.fillStyle = "#fffaf0";
      ctx.fillText("SERVICE", r(SHAFT_WIDTH + 90), r(roomY + 34));
    }
  });

  // Cyan vertical seam marker at exact x = 36 (shaft/floor boundary, zero gap)
  ctx.fillStyle = PALETTE.cyanBevel;
  ctx.fillRect(r(SHAFT_WIDTH), r(playTop), 1, r(playBottom - playTop));

  // Shaft label strip
  ctx.font = '8px "HappyPixel", monospace';
  ctx.textAlign = "center";
  ctx.fillStyle = PALETTE.cyanBevel;
  ctx.fillText("36px", r(SHAFT_WIDTH / 2), r(playTop + 10));
  ctx.fillStyle = "#8da0cc";
  ctx.fillText("SHFT", r(SHAFT_WIDTH / 2), r(playBottom - 10));

  // Top HUD Bar (y: 0..20)
  ctx.fillStyle = PALETTE.hudNavy;
  ctx.fillRect(0, 0, VIEWPORT_W, r(TOP_HUD_HEIGHT));
  ctx.fillStyle = PALETTE.cyanBevel;
  ctx.fillRect(0, r(TOP_HUD_HEIGHT - 1), VIEWPORT_W, 1);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '8px "HappyPixel", monospace';
  ctx.fillStyle = PALETTE.goldHighlight;
  ctx.fillText(GAME_TITLE.toUpperCase(), r(VIEWPORT_W / 2), r(TOP_HUD_HEIGHT / 2));

  // Bottom HUD Bar (y: 360..384)
  ctx.fillStyle = PALETTE.hudNavy;
  ctx.fillRect(0, r(playBottom), VIEWPORT_W, r(BOTTOM_HUD_HEIGHT));
  ctx.fillStyle = PALETTE.cyanBevel;
  ctx.fillRect(0, r(playBottom), VIEWPORT_W, 1);

  // Palette swatches inside bottom bar
  const swatches = [
    PALETTE.cyanBevel,
    PALETTE.goldHighlight,
    PALETTE.emeraldButton,
    PALETTE.crimsonAlert,
    PALETTE.purpleModal,
  ];
  swatches.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.fillRect(r(6 + i * 9), r(playBottom + 8), 7, 8);
  });

  ctx.textAlign = "right";
  ctx.fillStyle = PALETTE.emeraldButton;
  ctx.fillText(`216x384 · ${APP_VERSION}`, r(VIEWPORT_W - 6), r(playBottom + BOTTOM_HUD_HEIGHT / 2));

  // Crisp outer frame
  ctx.strokeStyle = PALETTE.inkOutline;
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, VIEWPORT_W - 1, VIEWPORT_H - 1);
}

// Initial draw immediately + redraw once Silkscreen font finishes loading
drawTestGrid(stage.ctx);
document.fonts.ready.then(() => {
  drawTestGrid(stage.ctx);
  stage.syncScale();
});
