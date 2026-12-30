import "./style.css";
import { GAME_TITLE, PALETTE, VIEWPORT_H, VIEWPORT_W } from "./config/ThemeConstants";
import { TowerView } from "./core/TowerView";
import { AssetLoader } from "./engine/AssetLoader";
import { Camera } from "./engine/Camera";
import { CanvasStage } from "./engine/CanvasStage";
import { InputManager } from "./engine/InputManager";
import { AudioManager } from "./systems/AudioManager";
import { GameManager } from "./systems/GameManager";
import { SkyWeatherSystem } from "./systems/SkyWeatherSystem";
import { openDevCheatModal } from "./ui/DevCheatModal";
import { MAX_VIP_QUEUE_SIZE } from "./core/ElevatorSystem";
import { ModalManager } from "./ui/ModalManager";
import { openNewsFlashModal } from "./ui/NewsFlashModal";
import { openOfflineModal } from "./ui/OfflineModal";

const appEl = document.querySelector<HTMLElement>("#app");
if (!appEl) {
  throw new Error("Missing #app container element.");
}

const stage = new CanvasStage(appEl);
const gm = GameManager.getInstance();
const audio = AudioManager.getInstance();
audio.init();
gm.saveManager.startAutoSave();

const assets = new AssetLoader();
// Preload Mayor Cat portrait & header icons into DOM image cache at boot (zero late pop-in)
for (const rel of [
  "assets/sprites/icons/mission_portrait.png",
  "assets/sprites/icons/wrench.png",
  "assets/sprites/icons/keyhole.png",
  "assets/sprites/icons/coin.png",
  "assets/sprites/icons/crystal.png",
]) {
  const preload = new Image();
  preload.src = AssetLoader.resolveAssetUrl(rel);
}

const modalManager = new ModalManager(stage.modalRoot, {
  onAudioDuckChange: (ducked) => audio.setMenuDuck(ducked),
});

const camera = new Camera({
  isModalOpen: () => modalManager.isOpen(),
  getReducedMotion: () => gm.getState().settings.reducedMotion,
});

const input = new InputManager(stage, camera);
const towerView = new TowerView(assets, camera, input, modalManager);

const syncPauseAndDuck = () => {
  const active = modalManager.isOpen() || towerView.isMinigameActive();
  camera.setPaused(active);
  audio.setMenuDuck(active);
};

modalManager.setHooks({
  onCameraPauseChange: () => syncPauseAndDuck(),
  onAudioDuckChange: () => syncPauseAndDuck(),
});
towerView.setMinigameActiveHook(() => syncPauseAndDuck());

// Expose lightweight debug/QA handle for mobile DevTools verification
declare global {
  interface Window {
    __HHR__?: {
      stage: CanvasStage;
      assets: AssetLoader;
      camera: Camera;
      input: InputManager;
      modalManager: ModalManager;
      gameManager: GameManager;
      towerView: TowerView;
      elevatorSystem: ReturnType<TowerView["getElevatorSystem"]>;
      triggerOfflineModal: (seconds?: number) => void;
      skyWeather: SkyWeatherSystem;
      openNewsFlash: (headlineIndex?: number) => void;
    };
  }
}

const OFFLINE_MIN_SEC = 60;
const showOfflineIfEligible = (elapsedSec: number) => {
  if (elapsedSec < OFFLINE_MIN_SEC) return;
  if (modalManager.isOpen() || towerView.isMinigameActive()) return;
  const result = gm.processOfflineElapsed(elapsedSec);
  if (result.coinsEarned.toNumber() > 0 || result.finishedFloors.length > 0) {
    openOfflineModal({ modalManager, result });
  }
};

window.__HHR__ = {
  stage,
  assets,
  camera,
  input,
  modalManager,
  gameManager: gm,
  towerView,
  elevatorSystem: towerView.getElevatorSystem(),
  triggerOfflineModal: (seconds = 7200) => {
    const result = gm.processOfflineElapsed(seconds);
    openOfflineModal({ modalManager, result });
  },
  skyWeather: SkyWeatherSystem.getInstance(),
  openNewsFlash: (headlineIndex?: number) => {
    openNewsFlashModal({ modalManager, headlineIndex });
  },
};

if (import.meta.env.DEV) {
  window.addEventListener("keydown", (event) => {
    if (event.code !== "Backquote") return;
    const tag = (event.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    event.preventDefault();
    if (modalManager.getActive()?.id === "dev_cheat_modal") {
      modalManager.pop();
      return;
    }
    openDevCheatModal({
      modalManager,
      onSpawnVipType: (vipType) => {
        const es = towerView.getElevatorSystem();
        if (es.getVipQueue().length >= MAX_VIP_QUEUE_SIZE) return false;
        return es.spawnPassenger(true, vipType) !== null;
      },
      onCycleSkyWeather: () => {
        const next = SkyWeatherSystem.getInstance().cycleSkyWeather();
        towerView.showToast(`${next.sky} • ${next.weather}`);
      },
      onTriggerNewsFlash: () => {
        openNewsFlashModal({ modalManager });
      },
      onToast: (msg) => towerView.showToast(msg),
    });
  });
}

let hiddenAtMs: number | null = null;
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    hiddenAtMs = Date.now();
  } else if (hiddenAtMs !== null) {
    const elapsedSec = Math.max(0, Math.floor((Date.now() - hiddenAtMs) / 1000));
    hiddenAtMs = null;
    showOfflineIfEligible(elapsedSec);
  }
});

function drawLoadingScreen(progress: number, loaded: number, total: number): void {
  const ctx = stage.ctx;
  stage.disableSmoothing();

  ctx.fillStyle = "#2b1b12";
  ctx.fillRect(0, 0, VIEWPORT_W, VIEWPORT_H);

  // Cozy oak/parchment loading card
  ctx.fillStyle = PALETTE.inkOutline;
  ctx.fillRect(14, 138, VIEWPORT_W - 28, 108);
  ctx.fillStyle = "#7a4b2a";
  ctx.fillRect(16, 140, VIEWPORT_W - 32, 104);
  ctx.fillStyle = "#f5ebd6";
  ctx.fillRect(20, 144, VIEWPORT_W - 40, 96);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = '8px "HappyPixel", monospace';
  ctx.fillStyle = "#4a2e1b";
  ctx.fillText(GAME_TITLE.toUpperCase(), VIEWPORT_W / 2, 168);

  // Honey-gold progress bar
  const barX = 36;
  const barY = 192;
  const barW = VIEWPORT_W - 72;
  const barH = 14;
  ctx.fillStyle = PALETTE.inkOutline;
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = "#e2d1ae";
  ctx.fillRect(barX + 1, barY + 1, barW - 2, barH - 2);

  const clamped = Math.max(0, Math.min(1, progress));
  const fillW = Math.round((barW - 4) * clamped);
  if (fillW > 0) {
    ctx.fillStyle = "#e5a93b";
    ctx.fillRect(barX + 2, barY + 2, fillW, barH - 4);
    ctx.fillStyle = "#fbd983";
    ctx.fillRect(barX + 2, barY + 2, fillW, 3);
  }

  ctx.fillStyle = "#6e4f3a";
  ctx.fillText(`${loaded} / ${total}`, VIEWPORT_W / 2, 222);
}

let lastFrameMs = 0;
let accumulatorSec = 0;
let lastConstructionTickSec = 0;

function tickConstructionTimers(dtSec: number): void {
  lastConstructionTickSec += dtSec;
  if (lastConstructionTickSec < 1) return;
  const wholeSec = Math.floor(lastConstructionTickSec);
  lastConstructionTickSec -= wholeSec;

  const state = gm.getState();
  let completedAny = false;
  for (const floor of state.floors) {
    if (floor.constructionRemainingSec > 0) {
      floor.constructionRemainingSec = Math.max(0, floor.constructionRemainingSec - wholeSec);
      if (floor.constructionRemainingSec === 0) {
        completedAny = true;
      }
    }
  }
  if (completedAny) {
    gm.saveManager.saveNow();
  }
  gm.tickRestockTimers(wholeSec);
  const autoStocked = gm.tickAutoStock(wholeSec, towerView.getActiveMinigameTarget());
  if (autoStocked.length > 0) {
    for (const item of autoStocked) {
      towerView.spawnPopup({
        kind: "text",
        x: 126,
        y: -item.floorIndex * 68 + 30,
        text: `AUTO T${item.tier}`,
        color: "#7ed1c8",
        durationSec: 1.4,
        worldSpace: true,
      });
    }
  }
}

function frame(nowMs: number): void {
  requestAnimationFrame(frame);

  if (lastFrameMs === 0) {
    lastFrameMs = nowMs;
    return;
  }

  const rawDt = Math.min(0.1, Math.max(0, (nowMs - lastFrameMs) / 1000));
  lastFrameMs = nowMs;

  const batterySaver = gm.getState().settings.batterySaver30Fps;
  accumulatorSec += rawDt;
  const minInterval = batterySaver ? 1 / 30 : 0;
  if (accumulatorSec < minInterval) {
    return;
  }

  const dtSec = accumulatorSec;
  accumulatorSec = 0;

  tickConstructionTimers(dtSec);
  camera.update(dtSec);
  towerView.update(dtSec);

  stage.disableSmoothing();
  towerView.render(stage.ctx);
}

async function bootstrap(): Promise<void> {
  drawLoadingScreen(0, 0, assets.getTotalAssetCount());
  await assets.loadAll((loaded, total) => {
    drawLoadingScreen(loaded / Math.max(1, total), loaded, total);
  });
  // Snap camera cleanly to starter tower once fonts/sprites finish
  camera.clamp();
  stage.syncScale();
  towerView.render(stage.ctx);
  // Check elapsed offline time using the timestamp loaded from disk before auto-save runs
  const bootElapsedSec = Math.max(0, Math.floor((Date.now() - gm.getInitialSavedAtMs()) / 1000));
  showOfflineIfEligible(bootElapsedSec);
  requestAnimationFrame(frame);
}

void bootstrap();
