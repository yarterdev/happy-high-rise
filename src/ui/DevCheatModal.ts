import { AssetLoader } from "../engine/AssetLoader";
import type { VipType } from "../models/GameTypes";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { t } from "../systems/I18n";
import type { ModalManager } from "./ModalManager";
import { openOfflineModal } from "./OfflineModal";

export interface DevCheatModalOptions {
  modalManager: ModalManager;
  onSummonNeighbor?: () => boolean;
  onSpawnVipType?: (vipType: VipType) => boolean;
  onToast?: (msg: string) => void;
  /** Optional v1.1/v1.5 hooks — rendered strictly when provided. */
  onCycleSkyWeather?: () => void;
  onTriggerNewsFlash?: () => void;
  onSpawnProblemBubble?: (kind: "orange" | "blue" | "pink") => void;
}

/**
 * Step 10.5 Hidden Developer Cheat Menu (memory-only session unlock).
 * Styled strictly in Happy High-Rise's cozy oak/walnut wood + cream parchment theme.
 */
export function openDevCheatModal(options: DevCheatModalOptions): void {
  const {
    modalManager,
    onSummonNeighbor,
    onSpawnVipType,
    onToast,
    onCycleSkyWeather,
    onTriggerNewsFlash,
    onSpawnProblemBubble,
  } = options;
  const gm = GameManager.getInstance();
  const audio = AudioManager.getInstance();

  let hardResetArmed = false;
  let statusTimer: number | null = null;

  const root = document.createElement("div");
  root.className = "hhr-screen-modal hhr-dev-screen";

  const header = document.createElement("header");
  header.className = "hhr-screen-topbar hhr-dev-topbar";

  const badge = document.createElement("span");
  badge.className = "hhr-dev-badge";
  badge.textContent = "DEV";

  const title = document.createElement("h2");
  title.className = "hhr-dev-title";
  title.textContent = "Developer Tools";

  const closeTop = document.createElement("button");
  closeTop.type = "button";
  closeTop.className = "hhr-mini-btn";
  closeTop.dataset.action = "dev-close";
  closeTop.textContent = "Close";
  closeTop.addEventListener("click", () => {
    audio.playTap();
    modalManager.pop();
  });

  header.append(badge, title, closeTop);

  // Live summary strip
  const statsBar = document.createElement("div");
  statsBar.className = "hhr-dev-stats";

  const body = document.createElement("main");
  body.className = "hhr-dev-body";

  const toastEl = document.createElement("div");
  toastEl.className = "hhr-menu-inline-toast";
  toastEl.hidden = true;

  const setStatus = (msg: string) => {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    if (statusTimer !== null) window.clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => {
      statusTimer = null;
      toastEl.hidden = true;
    }, 2400);
    onToast?.(msg);
  };

  const renderStats = () => {
    const s = gm.getState();
    statsBar.innerHTML = "";

    const makeChip = (iconRel: string | null, text: string, key: string) => {
      const chip = document.createElement("div");
      chip.className = "hhr-dev-chip";
      chip.dataset.devStat = key;
      if (iconRel) {
        const icon = document.createElement("img");
        icon.src = AssetLoader.resolveAssetUrl(iconRel);
        icon.alt = key;
        icon.draggable = false;
        chip.appendChild(icon);
      }
      const span = document.createElement("span");
      span.textContent = text;
      chip.appendChild(span);
      return chip;
    };

    statsBar.append(
      makeChip("assets/sprites/icons/coin.png", gm.getCoins().toFormattedString(), "coins"),
      makeChip("assets/sprites/icons/crystal.png", String(gm.getCrystals()), "crystals"),
      makeChip("assets/sprites/icons/person.png", String(s.neighbors.length), "neighbors"),
      makeChip("assets/sprites/icons/building.png", String(gm.getBuiltFloorCount()), "floors"),
    );
  };

  const makeSection = (heading: string): { section: HTMLElement; grid: HTMLElement } => {
    const section = document.createElement("section");
    section.className = "hhr-dev-section";
    const h = document.createElement("h3");
    h.className = "hhr-dev-section-title";
    h.textContent = heading;
    const grid = document.createElement("div");
    grid.className = "hhr-dev-grid";
    section.append(h, grid);
    return { section, grid };
  };

  const makeBtn = (
    label: string,
    id: string,
    variant: "parchment" | "sage" | "honey" | "terracotta",
    onClick: () => void,
  ): HTMLButtonElement => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `hhr-dev-btn is-${variant}`;
    btn.dataset.devAction = id;
    btn.textContent = label;
    btn.addEventListener("click", () => {
      audio.playTap();
      onClick();
      renderStats();
    });
    return btn;
  };

  // --- 1. Economy ---
  const econ = makeSection("Economy");
  econ.grid.append(
    makeBtn("+100K Coins", "add-100k", "honey", () => {
      gm.addCoins(100_000);
      audio.playPerfect();
      setStatus("+100K Coins added!");
    }),
    makeBtn("Coins x1,000", "mul-1000", "honey", () => {
      const next = gm.multiplyCoins(1000);
      audio.playPerfect();
      setStatus(`Coins x1,000 -> ${next.toFormattedString()}`);
    }),
    makeBtn("+100 Crystals", "add-100-crystals", "sage", () => {
      gm.addCrystals(100);
      audio.playPerfect();
      setStatus("+100 Crystals added!");
    }),
  );

  // --- 2. Tower ---
  const tower = makeSection("Tower");
  tower.grid.append(
    makeBtn("Finish All Construction", "finish-all", "sage", () => {
      const finished = gm.finishAllConstruction();
      audio.playPerfect();
      setStatus(
        finished.length > 0
          ? `Finished ${finished.length} floor(s)!`
          : "No floors currently building.",
      );
    }),
    makeBtn("Restock All Shops 2.0x", "restock-all", "sage", () => {
      const count = gm.restockAllShopsPerfect();
      audio.playPerfect();
      setStatus(count > 0 ? `Restocked ${count} tier(s) at 2.0x!` : "No unlocked tiers to restock.");
    }),
    makeBtn("Max Elevator Speed", "max-elevator", "parchment", () => {
      const lv = gm.maxElevatorSpeed();
      audio.playPerfect();
      setStatus(`Elevator speed maxed (Lv.${lv})!`);
    }),
    makeBtn("Unlock All Decor & Hats", "unlock-cosmetics", "parchment", () => {
      const res = gm.unlockAllCosmetics();
      audio.playPerfect();
      setStatus(`Unlocked +${res.decorAdded} decor, +${res.hatsAdded} hats!`);
    }),
  );

  // --- 3. Arrivals ---
  const arrivals = makeSection("Arrivals");
  arrivals.grid.append(
    makeBtn("Summon Neighbor", "summon-neighbor", "sage", () => {
      const ok = onSummonNeighbor ? onSummonNeighbor() : gm.summonNeighborToOpenApt() !== null;
      if (ok) {
        audio.playPerfect();
        setStatus("New Neighbor arrived!");
      } else {
        audio.playError();
        setStatus("No open apartment slot (build Residential).");
      }
    }),
    makeBtn("Spawn Big Spender", "spawn-big-spender", "honey", () => {
      const ok = onSpawnVipType?.("big_spender") ?? false;
      if (ok) {
        audio.playPerfect();
        setStatus("Big Spender queued at Arrivals!");
      } else {
        audio.playError();
        setStatus("VIP queue full (5/5).");
      }
    }),
    makeBtn("Spawn Level Mover", "spawn-level-mover", "honey", () => {
      const ok = onSpawnVipType?.("level_mover") ?? false;
      if (ok) {
        audio.playPerfect();
        setStatus("Level Mover queued at Arrivals!");
      } else {
        audio.playError();
        setStatus("VIP queue full (5/5).");
      }
    }),
    makeBtn("Spawn Celebrity", "spawn-celebrity", "honey", () => {
      const ok = onSpawnVipType?.("celebrity") ?? false;
      if (ok) {
        audio.playPerfect();
        setStatus("Celebrity queued at Arrivals!");
      } else {
        audio.playError();
        setStatus("VIP queue full (5/5).");
      }
    }),
    makeBtn("Trigger Seek-and-Find Event", "trigger-seek", "parchment", () => {
      const target = gm.startSeekBounty();
      if (target) {
        const theme = t(`bounty.theme.${gm.getSeekEventTheme()}`);
        audio.playPerfect();
        setStatus(`${theme}: Find ${target.name}!`);
      } else {
        audio.playError();
        setStatus("Need at least 1 Neighbor for event.");
      }
    }),
  );

  // --- 4. Offline / Save ---
  const saveSec = makeSection("Offline / Save");
  const hardResetBtn = document.createElement("button");
  hardResetBtn.type = "button";
  hardResetBtn.className = "hhr-dev-btn is-terracotta";
  hardResetBtn.dataset.devAction = "hard-reset";
  hardResetBtn.textContent = "Hard Reset Save";
  hardResetBtn.addEventListener("click", () => {
    if (!hardResetArmed) {
      hardResetArmed = true;
      audio.playError();
      hardResetBtn.textContent = "Tap Again to Wipe!";
      hardResetBtn.classList.add("is-armed");
      setStatus("Warning: tap again to permanently wipe save.");
      return;
    }
    hardResetArmed = false;
    hardResetBtn.textContent = "Hard Reset Save";
    hardResetBtn.classList.remove("is-armed");
    gm.saveManager.resetSave();
    audio.playTap();
    renderStats();
    setStatus("Save wiped to fresh starter tower!");
  });

  const simOffline = (seconds: number, label: string) => {
    const res = gm.processOfflineElapsed(seconds);
    audio.playPerfect();
    renderStats();
    openOfflineModal({
      modalManager,
      result: res,
      onContinue: () => {
        renderStats();
        setStatus(`${label}: +${res.coinsEarned.toFormattedString()} Coins`);
      },
    });
  };

  const tutToggleBtn = document.createElement("button");
  tutToggleBtn.type = "button";
  tutToggleBtn.className = "hhr-dev-btn is-sage";
  tutToggleBtn.dataset.devAction = "toggle-tutorial";
  const syncTutLabel = () => {
    tutToggleBtn.textContent = gm.getState().tutorialCompleted
      ? "Reset Tutorial"
      : "Complete Tutorial";
  };
  syncTutLabel();
  tutToggleBtn.addEventListener("click", () => {
    if (gm.getState().tutorialCompleted) {
      gm.resetTutorial();
      audio.playTap();
      setStatus("Tutorial reset to Step 1/6!");
    } else {
      gm.completeTutorial();
      audio.playPerfect();
      setStatus("Tutorial marked completed!");
    }
    syncTutLabel();
  });

  saveSec.grid.append(
    makeBtn("Simulate Offline +2h", "offline-2h", "honey", () => simOffline(7200, "Offline +2h")),
    makeBtn("Simulate Offline +8h", "offline-8h", "honey", () => simOffline(28800, "Offline +8h")),
    tutToggleBtn,
    hardResetBtn,
  );

  body.append(econ.section, tower.section, arrivals.section, saveSec.section);

  // --- 5. Conditional v1.1 / v1.5 Hooks (rendered strictly when present) ---
  if (onCycleSkyWeather || onTriggerNewsFlash || onSpawnProblemBubble) {
    const extra = makeSection("v1.1 / v1.5 Hooks");
    if (onCycleSkyWeather) {
      extra.grid.append(
        makeBtn("Cycle Sky / Weather", "cycle-weather", "parchment", () => {
          onCycleSkyWeather();
          setStatus("Cycled sky & weather!");
        }),
      );
    }
    if (onTriggerNewsFlash) {
      extra.grid.append(
        makeBtn("Trigger News Flash", "trigger-news", "parchment", () => {
          onTriggerNewsFlash();
          setStatus("Triggered News Flash!");
        }),
      );
    }
    if (onSpawnProblemBubble) {
      extra.grid.append(
        makeBtn("Bubble: Orange", "bubble-orange", "honey", () => onSpawnProblemBubble("orange")),
        makeBtn("Bubble: Blue", "bubble-blue", "parchment", () => onSpawnProblemBubble("blue")),
        makeBtn("Bubble: Pink", "bubble-pink", "terracotta", () => onSpawnProblemBubble("pink")),
      );
    }
    body.appendChild(extra.section);
  }

  const footer = document.createElement("footer");
  footer.className = "hhr-screen-bottombar hhr-dev-footer";
  const note = document.createElement("small");
  note.className = "hhr-dev-note";
  note.textContent = "Memory-only session unlock • Resets on reload";
  const doneBtn = document.createElement("button");
  doneBtn.type = "button";
  doneBtn.className = "hhr-corner-red-x";
  doneBtn.setAttribute("aria-label", t("menu.close"));
  doneBtn.innerHTML = `<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true"><path d="M2 1h2v1h1v1h2V2h1V1h2v2H9v1H8v2h1v1h1v2H8V8H7V7H5v1H4v1H2V7h1V6h1V4H3V3H2z" fill="#1a1624" transform="translate(0,1)"/><path d="M2 1h2v1h1v1h2V2h1V1h2v2H9v1H8v2h1v1h1v2H8V8H7V7H5v1H4v1H2V7h1V6h1V4H3V3H2z" fill="#fff6e5"/></svg>`;
  doneBtn.addEventListener("click", () => {
    audio.playTap();
    modalManager.pop();
  });
  footer.append(note, doneBtn);

  root.append(header, statsBar, body, toastEl, footer);
  renderStats();

  const offCoins = gm.on("coinsChanged", renderStats);
  const offCrystals = gm.on("crystalsChanged", renderStats);
  const offState = gm.on("stateChanged", renderStats);

  modalManager.push({
    id: "dev_cheat_modal",
    element: root,
    dismissOnBackdrop: false,
    onClose: () => {
      if (statusTimer !== null) window.clearTimeout(statusTimer);
      offCoins();
      offCrystals();
      offState();
    },
  });
}
