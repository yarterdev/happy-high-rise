import { DECOR_CATALOG, HAT_CATALOG } from "../config/CosmeticCatalog";
import { APP_VERSION, SAVE_BACKUP_FILENAME } from "../config/ThemeConstants";
import { AssetLoader } from "../engine/AssetLoader";
import { getHeadTopOffset } from "../entities/NPCEntity";
import { ALL_SPECIES, type FloorData, type SeasonId, type VipType } from "../models/GameTypes";
import { ALL_RADIO_STATIONS, AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { I18n, t, type SupportedLanguage } from "../systems/I18n";
import { ALL_SEASONS, SkyWeatherSystem } from "../systems/SkyWeatherSystem";
import { getFloorSynergies } from "../systems/SynergySystem";
import { openCompatibilityModal } from "./CompatibilityModal";
import { createInlineCurrency } from "./CurrencyUI";
import { openDevCheatModal } from "./DevCheatModal";
import { DevComboTracker } from "./DevComboTracker";
import { openHelpModal } from "./HelpModal";
import type { ModalManager } from "./ModalManager";
import { openStoreSubMenu } from "./StoreSubMenu";

export type MenuViewId =
  | "grid"
  | "achievements"
  | "quick_jump"
  | "settings"
  | "neighbors"
  | "levels"
  | "album"
  | "connect"
  | "inventory"
  | "daily_gift"
  | "towertalk"
  | "missions";

export interface OpenMainMenuOptions {
  modalManager: ModalManager;
  initialView?: MenuViewId;
  onPanToFloor?: (floorIndex: number) => void;
  onPanToRooftop?: () => void;
  onOpenResidential?: (floorIndex: number) => void;
  onOpenCommercial?: (floorIndex: number) => void;
  onSpawnVip?: () => boolean;
  onSpawnVipType?: (vipType: VipType) => boolean;
  onSummonNeighbor?: () => boolean;
  isElevatorRideActive?: () => boolean;
  onCycleSkyWeather?: () => void;
  onTriggerNewsFlash?: () => void;
  onSpawnProblemBubble?: (kind: "orange" | "blue" | "pink") => void;
  onToast?: (msg: string) => void;
}

function img(path: string, alt: string, className = ""): HTMLImageElement {
  const el = document.createElement("img");
  el.src = AssetLoader.resolveAssetUrl(path);
  el.alt = alt;
  el.draggable = false;
  if (className) el.className = className;
  return el;
}

function formatTimestamp(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * 9-Grid Main Menu matching reference 5890.png:
 * - Persistent Top Utility Bar stays visible across ALL sub-views (including Settings!)
 *   Population | Achievements (controller.png) | Quick-Jump (keyhole.png) | Settings (wrench.png) | Floor Count
 * - Center 3x3 grid: Neighbors, Levels, Album, Store, Connect, Inventory,
 *   Get Crystals (7-day Daily Gift), TowerTalk (50-post cap + red unread badge), Missions
 * - Persistent Bottom Bar: Coins [+], Crystals [+], Red [X]
 */
export function openMainMenuGrid(options: OpenMainMenuOptions): void {
  const {
    modalManager,
    initialView = "grid",
    onPanToFloor,
    onPanToRooftop,
    onOpenResidential,
    onOpenCommercial,
    onSpawnVip,
    onSpawnVipType,
    onSummonNeighbor,
    isElevatorRideActive,
    onCycleSkyWeather,
    onTriggerNewsFlash,
    onSpawnProblemBubble,
    onToast,
  } = options;
  const gm = GameManager.getInstance();

  let activeView: MenuViewId = initialView;
  let resetArmed = false;
  let swapMode = false;
  let swapFirstFloorIndex: number | null = null;
  let exportedJsonText: string | null = null;
  let importDraft = "";
  let statusMsg: string | null = null;
  let statusTimer: number | null = null;

  const combo = new DevComboTracker(() => {
    AudioManager.getInstance().playPerfect();
    AudioManager.getInstance().haptic(20);
    openDevCheatModal({
      modalManager,
      onSummonNeighbor,
      onSpawnVipType,
      onCycleSkyWeather,
      onTriggerNewsFlash,
      onSpawnProblemBubble,
      onToast,
    });
  });

  const root = document.createElement("div");
  root.className = "hhr-screen-modal hhr-menu-screen";

  // Persistent chrome slots so Top Utility Bar & Bottom Bar never unmount during sub-view navigation
  const topBarEl = document.createElement("header");
  topBarEl.className = "hhr-screen-topbar hhr-menu-topbar";

  const bodyEl = document.createElement("main");
  bodyEl.className = "hhr-menu-body";

  const toastEl = document.createElement("div");
  toastEl.className = "hhr-menu-inline-toast";
  toastEl.hidden = true;

  const bottomBarEl = document.createElement("footer");
  bottomBarEl.className = "hhr-screen-bottombar";

  root.append(topBarEl, bodyEl, toastEl, bottomBarEl);

  const showStatus = (msg: string) => {
    statusMsg = msg;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    if (statusTimer !== null) window.clearTimeout(statusTimer);
    statusTimer = window.setTimeout(() => {
      statusMsg = null;
      statusTimer = null;
      toastEl.hidden = true;
    }, 2400);
    onToast?.(msg);
  };

  const openStore = () => {
    combo.reset();
    openStoreSubMenu({
      modalManager,
      onSpawnVip,
      onOpenDailyGift: () => switchView("daily_gift"),
      onToast,
    });
  };

  const switchView = (next: MenuViewId) => {
    AudioManager.getInstance().playTap();
    combo.reset();
    resetArmed = false;
    activeView = next;
    if (next === "achievements") {
      gm.checkAchievements();
    } else if (next === "towertalk") {
      gm.markAllTowerTalkRead();
    }
    renderBody();
    renderTopBar();
    bodyEl.scrollTop = 0;
  };

  const jumpToFloor = (floor: FloorData, openInspect = false) => {
    AudioManager.getInstance().playTap();
    onPanToFloor?.(floor.floorIndex);
    modalManager.closeAll();
    if (openInspect && floor.constructionRemainingSec <= 0) {
      if (floor.type === "residential") {
        onOpenResidential?.(floor.floorIndex);
      } else if (gm.isCommercialFloor(floor)) {
        onOpenCommercial?.(floor.floorIndex);
      }
    }
  };

  const renderTopBar = () => {
    const state = gm.getState();
    topBarEl.innerHTML = "";

    const popPill = document.createElement("div");
    popPill.className = "hhr-stat-pill";
    popPill.dataset.menuStat = "population";
    popPill.appendChild(img("assets/sprites/icons/person.png", "Population"));
    const popSpan = document.createElement("span");
    popSpan.textContent = String(state.neighbors.length);
    popPill.appendChild(popSpan);

    const utils = document.createElement("div");
    utils.className = "hhr-menu-util-tabs";

    const hasClaimableAch = state.achievements.some((a) => a.unlocked && !a.claimed);

    const makeUtilBtn = (
      view: MenuViewId,
      iconPath: string,
      label: string,
      dotColor?: string,
    ): HTMLButtonElement => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `hhr-util-btn${activeView === view ? " is-active" : ""}`;
      btn.dataset.utilTab = view;
      btn.setAttribute("aria-label", label);
      btn.title = label;
      btn.appendChild(img(iconPath, label));
      if (dotColor) {
        const dot = document.createElement("span");
        dot.className = "hhr-util-dot";
        dot.style.background = dotColor;
        btn.appendChild(dot);
      }
      btn.addEventListener("click", () => {
        switchView(activeView === view ? "grid" : view);
      });
      return btn;
    };

    const helpBtn = document.createElement("button");
    helpBtn.type = "button";
    const highlightHelp =
      !state.tutorialCompleted && state.tutorialStep === 5;
    helpBtn.className = `hhr-util-btn hhr-util-help-btn${highlightHelp ? " is-tutorial-spotlight" : ""}`;
    helpBtn.dataset.utilTab = "help";
    helpBtn.setAttribute("aria-label", t("help.button_label"));
    helpBtn.title = t("help.button_label");
    helpBtn.textContent = "?";
    helpBtn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      const wasMandatoryStep5 = !gm.getState().tutorialCompleted && gm.getState().tutorialStep === 5;
      openHelpModal({ modalManager });
      if (wasMandatoryStep5) {
        AudioManager.getInstance().playPerfect();
        onToast?.(t("tut.done_toast"));
      }
      renderTopBar();
    });

    utils.append(
      makeUtilBtn(
        "achievements",
        "assets/sprites/icons/controller.png",
        t("menu.achievements"),
        hasClaimableAch ? "#f7c948" : undefined,
      ),
      makeUtilBtn("quick_jump", "assets/sprites/icons/keyhole.png", t("menu.quick_jump")),
      makeUtilBtn("settings", "assets/sprites/icons/wrench.png", t("menu.settings")),
      helpBtn,
    );

    const floorPill = document.createElement("div");
    floorPill.className = "hhr-stat-pill";
    floorPill.dataset.menuStat = "floors";
    floorPill.appendChild(img("assets/sprites/icons/building.png", "Floors"));
    const floorSpan = document.createElement("span");
    floorSpan.textContent = String(gm.getBuiltFloorCount());
    floorPill.appendChild(floorSpan);
    floorPill.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      if (activeView === "settings") {
        combo.handleFloorCountTap();
      } else {
        combo.handleStrayTap();
      }
    });

    topBarEl.append(popPill, utils, floorPill);
  };

  const renderBottomBar = () => {
    bottomBarEl.innerHTML = "";

    const coinsPill = document.createElement("div");
    coinsPill.className = "hhr-currency-pill";
    coinsPill.appendChild(img("assets/sprites/icons/coin.png", "Coins"));
    const coinsSpan = document.createElement("span");
    coinsSpan.textContent = gm.getCoins().toFormattedString();
    coinsPill.appendChild(coinsSpan);
    const coinsPlus = document.createElement("button");
    coinsPlus.type = "button";
    coinsPlus.className = "hhr-plus-btn";
    coinsPlus.textContent = "+";
    coinsPlus.setAttribute("aria-label", t("menu.store"));
    coinsPlus.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      openStore();
    });
    coinsPill.appendChild(coinsPlus);

    const crystalPill = document.createElement("div");
    crystalPill.className = "hhr-currency-pill";
    crystalPill.appendChild(img("assets/sprites/icons/crystal.png", "Crystals"));
    const crystalSpan = document.createElement("span");
    crystalSpan.textContent = String(gm.getCrystals());
    crystalPill.appendChild(crystalSpan);
    const crystalPlus = document.createElement("button");
    crystalPlus.type = "button";
    crystalPlus.className = "hhr-plus-btn";
    crystalPlus.textContent = "+";
    crystalPlus.setAttribute("aria-label", t("menu.daily_gift"));
    crystalPlus.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      switchView("daily_gift");
    });
    crystalPill.appendChild(crystalPlus);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "hhr-corner-red-x";
    closeBtn.setAttribute("aria-label", t("menu.close"));
    closeBtn.innerHTML = `<svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true"><path d="M2 1h2v1h1v1h2V2h1V1h2v2H9v1H8v2h1v1h1v2H8V8H7V7H5v1H4v1H2V7h1V6h1V4H3V3H2z" fill="#1a1624" transform="translate(0,1)"/><path d="M2 1h2v1h1v1h2V2h1V1h2v2H9v1H8v2h1v1h1v2H8V8H7V7H5v1H4v1H2V7h1V6h1V4H3V3H2z" fill="#fff6e5"/></svg>`;
    closeBtn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      modalManager.pop();
    });

    bottomBarEl.append(coinsPill, crystalPill, closeBtn);
  };

  const makeSubHeader = (titleText: string, extra?: HTMLElement): HTMLElement => {
    const row = document.createElement("div");
    row.className = "hhr-menu-subhead";

    const back = document.createElement("button");
    back.type = "button";
    back.className = "hhr-mini-btn";
    back.dataset.action = "menu-back";
    back.textContent = `< ${t("menu.back")}`;
    back.addEventListener("click", () => switchView("grid"));

    const h = document.createElement("h3");
    h.className = "hhr-menu-subhead-title";
    h.textContent = titleText;

    row.append(back, h);
    if (extra) row.appendChild(extra);
    return row;
  };

  const makeGridTile = (opts: {
    id: string;
    label: string;
    iconEl: HTMLElement;
    badgeText?: string;
    badgeTone?: "red" | "gold" | "green";
    onClick: () => void;
  }): HTMLButtonElement => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "hhr-menu-tile";
    btn.dataset.menuTile = opts.id;

    const frame = document.createElement("div");
    frame.className = "hhr-tile-frame";
    frame.appendChild(opts.iconEl);
    if (opts.badgeText) {
      const badge = document.createElement("span");
      badge.className = `hhr-tile-badge is-${opts.badgeTone ?? "red"}`;
      badge.textContent = opts.badgeText;
      frame.appendChild(badge);
    }
    btn.appendChild(frame);

    const lbl = document.createElement("span");
    lbl.className = "hhr-tile-label";
    lbl.textContent = opts.label;
    btn.appendChild(lbl);

    btn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      opts.onClick();
    });
    return btn;
  };

  const renderGridView = () => {
    const state = gm.getState();
    const grid = document.createElement("div");
    grid.className = "hhr-menu-3x3";

    // 1. Neighbors
    const iNbr = document.createElement("div");
    iNbr.className = "hhr-tile-icon-pair";
    iNbr.appendChild(img("assets/sprites/animals/cat_orange.png", "Cat", "hhr-tile-img-char"));
    iNbr.appendChild(img("assets/sprites/animals/frog_green.png", "Frog", "hhr-tile-img-char"));
    grid.appendChild(
      makeGridTile({
        id: "neighbors",
        label: t("menu.neighbors"),
        iconEl: iNbr,
        onClick: () => switchView("neighbors"),
      }),
    );

    // 2. Levels
    const iLvl = document.createElement("div");
    iLvl.className = "hhr-tile-icon-box";
    iLvl.appendChild(img("assets/sprites/icons/building.png", "Levels", "hhr-tile-img-md"));
    grid.appendChild(
      makeGridTile({
        id: "levels",
        label: t("menu.levels"),
        iconEl: iLvl,
        onClick: () => switchView("levels"),
      }),
    );

    // 3. Album
    const iAlb = document.createElement("div");
    iAlb.className = "hhr-tile-icon-box";
    iAlb.appendChild(img("assets/sprites/decor/poster_retro.png", "Album", "hhr-tile-img-md"));
    grid.appendChild(
      makeGridTile({
        id: "album",
        label: t("menu.album"),
        iconEl: iAlb,
        onClick: () => switchView("album"),
      }),
    );

    // 4. Store
    const iStore = document.createElement("div");
    iStore.className = "hhr-tile-icon-pair";
    iStore.appendChild(img("assets/sprites/elevator/elevator_cab.png", "Store", "hhr-tile-img-tall"));
    iStore.appendChild(img("assets/sprites/icons/coin.png", "Coins", "hhr-tile-img-xs"));
    grid.appendChild(
      makeGridTile({
        id: "store",
        label: t("menu.store"),
        iconEl: iStore,
        onClick: openStore,
      }),
    );

    // 5. Connect (Records)
    const iConn = document.createElement("div");
    iConn.className = "hhr-tile-icon-box";
    iConn.appendChild(img("assets/sprites/icons/person.png", "Connect", "hhr-tile-img-md"));
    grid.appendChild(
      makeGridTile({
        id: "connect",
        label: t("menu.connect"),
        iconEl: iConn,
        onClick: () => switchView("connect"),
      }),
    );

    // 6. Inventory
    const iInv = document.createElement("div");
    iInv.className = "hhr-tile-icon-pair";
    iInv.appendChild(img("assets/sprites/hats/hat_beret.png", "Hats", "hhr-tile-img-sm"));
    iInv.appendChild(img("assets/sprites/decor/floor_lamp.png", "Decor", "hhr-tile-img-tall"));
    grid.appendChild(
      makeGridTile({
        id: "inventory",
        label: t("menu.inventory"),
        iconEl: iInv,
        onClick: () => switchView("inventory"),
      }),
    );

    // 7. Get Crystals (7-day Daily Login Gift)
    const iDaily = document.createElement("div");
    iDaily.className = "hhr-tile-icon-pair";
    iDaily.appendChild(img("assets/sprites/icons/crystal.png", "Crystals", "hhr-tile-img-sm"));
    iDaily.appendChild(img("assets/sprites/icons/coin.png", "Coins", "hhr-tile-img-sm"));
    grid.appendChild(
      makeGridTile({
        id: "daily_gift",
        label: t("menu.daily_gift"),
        iconEl: iDaily,
        badgeText: gm.canClaimDailyLogin() ? "!" : undefined,
        badgeTone: "green",
        onClick: () => switchView("daily_gift"),
      }),
    );

    // 8. TowerTalk (50-post cap + red unread badge matching 5890.png yellow ! bubble)
    const iTalk = document.createElement("div");
    iTalk.className = "hhr-tile-icon-box";
    iTalk.innerHTML = `<svg class="hhr-tile-svg-bubble" viewBox="0 0 24 22" shape-rendering="crispEdges" aria-hidden="true">
      <path d="M5 1h14v1h2v2h1v10h-1v2h-2v1h-5v1h-1v1h-1v1h-1v-3H5v-1H3v-2H2V4h1V2h2z" fill="#1a1624"/>
      <path d="M5 2h14v1h1v1h1v10h-1v1h-1v1h-6v2h-1v1h-1v-3H5v-1H4v-1H3V4h1V3h1z" fill="#f7c948"/>
      <path d="M5 3h13v1h1v1H4V4h1z" fill="#fff2b2"/>
      <path d="M11 5h2v6h-2zM11 12h2v2h-2z" fill="#1a1624"/>
    </svg>`;
    const unread = state.unreadTowerTalkCount;
    grid.appendChild(
      makeGridTile({
        id: "towertalk",
        label: t("menu.towertalk"),
        iconEl: iTalk,
        badgeText: unread > 0 ? String(Math.min(99, unread)) : undefined,
        badgeTone: "red",
        onClick: () => switchView("towertalk"),
      }),
    );

    // 9. Missions
    const iMiss = document.createElement("div");
    iMiss.className = "hhr-tile-icon-box";
    iMiss.appendChild(img("assets/sprites/icons/mission_portrait.png", "Missions", "hhr-tile-img-md"));
    const missionReady = state.missions.some((m) => m.completed && !m.claimed);
    grid.appendChild(
      makeGridTile({
        id: "missions",
        label: t("menu.missions"),
        iconEl: iMiss,
        badgeText: missionReady ? "!" : undefined,
        badgeTone: "gold",
        onClick: () => switchView("missions"),
      }),
    );

    bodyEl.appendChild(grid);
  };

  const renderAchievementsView = () => {
    gm.checkAchievements();
    const achs = gm.getState().achievements;
    const done = achs.filter((a) => a.unlocked).length;
    const summary = document.createElement("span");
    summary.className = "hhr-menu-pill-tag";
    summary.textContent = t("menu.ach_summary", { done, total: achs.length });
    bodyEl.appendChild(makeSubHeader(t("menu.achievements"), summary));

    const list = document.createElement("div");
    list.className = "hhr-menu-list";

    for (const ach of achs) {
      const card = document.createElement("div");
      card.className = `hhr-menu-card${ach.unlocked && !ach.claimed ? " is-ready" : ""}`;

      const info = document.createElement("div");
      info.className = "hhr-menu-card-copy";
      const title = document.createElement("strong");
      title.textContent = t(ach.titleKey as Parameters<typeof t>[0]);
      const desc = document.createElement("small");
      desc.textContent = t(ach.descKey as Parameters<typeof t>[0]);
      const prog = document.createElement("div");
      prog.className = "hhr-menu-prog-wrap";
      const bar = document.createElement("div");
      bar.className = "hhr-stock-bar";
      const fill = document.createElement("div");
      fill.className = "hhr-stock-bar-fill";
      fill.style.width = `${Math.min(100, Math.round((ach.progress / Math.max(1, ach.target)) * 100))}%`;
      bar.appendChild(fill);
      const ptxt = document.createElement("span");
      ptxt.textContent = t("menu.ach_progress", { progress: ach.progress, target: ach.target });
      prog.append(bar, ptxt);
      info.append(title, desc, prog);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `hhr-mini-btn${ach.unlocked && !ach.claimed ? " is-green" : ""}`;
      btn.dataset.achClaim = ach.id;
      if (ach.claimed) {
        btn.textContent = t("ach.claimed");
        btn.disabled = true;
      } else if (ach.unlocked) {
        btn.append(
          `${t("ach.claim")} `,
          createInlineCurrency("crystal", ach.rewardCrystals, { prefix: "+" }),
        );
        btn.addEventListener("click", () => {
          const gained = gm.claimAchievement(ach.id);
          if (gained > 0) {
            AudioManager.getInstance().playPerfect();
            AudioManager.getInstance().haptic(14);
            showStatus(`+${gained} ${t("hud.crystals")}!`);
            renderTopBar();
            renderBottomBar();
            renderBody();
          }
        });
      } else {
        btn.appendChild(createInlineCurrency("crystal", ach.rewardCrystals, { prefix: "+" }));
        btn.disabled = true;
      }

      card.append(info, btn);
      list.appendChild(card);
    }

    bodyEl.appendChild(list);
  };

  const renderQuickJumpView = () => {
    bodyEl.appendChild(makeSubHeader(t("menu.quick_jump")));
    const hint = document.createElement("p");
    hint.className = "hhr-menu-hint";
    hint.textContent = t("menu.jump_hint");
    bodyEl.appendChild(hint);

    const list = document.createElement("div");
    list.className = "hhr-menu-list";

    // Top Quick-Jump: Living Rooftop Terrace
    const roofBtn = document.createElement("button");
    roofBtn.type = "button";
    roofBtn.className = "hhr-menu-row-btn";
    roofBtn.dataset.jumpFloor = "rooftop";
    const roofTag = document.createElement("span");
    roofTag.className = "hhr-floor-num-tag";
    roofTag.textContent = "RF";
    const roofCopy = document.createElement("div");
    roofCopy.className = "hhr-menu-card-copy";
    const roofName = document.createElement("strong");
    roofName.textContent = t("rooftop.title");
    const roofMeta = document.createElement("small");
    roofMeta.textContent = t("rooftop.jump_desc");
    roofCopy.append(roofName, roofMeta);
    const roofGo = document.createElement("span");
    roofGo.className = "hhr-mini-btn is-amber";
    roofGo.textContent = t("menu.jump_to_floor");
    roofBtn.append(roofTag, roofCopy, roofGo);
    roofBtn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      if (onPanToRooftop) {
        onPanToRooftop();
      } else {
        onPanToFloor?.(gm.getMaxFloorIndex() + 1);
      }
      modalManager.closeAll();
    });
    list.appendChild(roofBtn);

    const floors = [...gm.getState().floors].sort((a, b) => b.floorIndex - a.floorIndex);
    for (const floor of floors) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hhr-menu-row-btn";
      btn.dataset.jumpFloor = String(floor.floorIndex);

      const tag = document.createElement("span");
      tag.className = "hhr-floor-num-tag";
      tag.textContent = floor.floorIndex === 0 ? "L" : `F${floor.floorIndex}`;

      const copy = document.createElement("div");
      copy.className = "hhr-menu-card-copy";
      const nm = document.createElement("strong");
      nm.textContent = floor.name;
      const meta = document.createElement("small");
      meta.textContent =
        floor.constructionRemainingSec > 0
          ? t("menu.building_tag")
          : floor.floorIndex < -1
            ? t("sublevel.jump_tag")
            : floor.type === "cargo_bay"
              ? t("hud.cargo_bay")
              : floor.type === "lobby"
                ? t("hud.arrivals")
                : t(`cat.${floor.type}` as Parameters<typeof t>[0]);
      copy.append(nm, meta);

      const go = document.createElement("span");
      go.className = "hhr-mini-btn is-green";
      go.textContent = t("menu.jump_to_floor");

      btn.append(tag, copy, go);
      btn.addEventListener("click", () => jumpToFloor(floor, false));
      list.appendChild(btn);
    }

    bodyEl.appendChild(list);
  };

  const renderNeighborsView = () => {
    const compatBtn = document.createElement("button");
    compatBtn.type = "button";
    compatBtn.className = "hhr-mini-btn is-amber";
    compatBtn.dataset.action = "menu-compat";
    compatBtn.textContent = t("social.compat_btn");
    compatBtn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      openCompatibilityModal({ modalManager });
    });
    bodyEl.appendChild(makeSubHeader(t("menu.neighbors"), compatBtn));
    const listData = gm.getState().neighbors;
    if (listData.length === 0) {
      const empty = document.createElement("div");
      empty.className = "hhr-empty-card";
      empty.textContent = t("menu.empty_neighbors");
      bodyEl.appendChild(empty);
      return;
    }

    const list = document.createElement("div");
    list.className = "hhr-menu-list";
    for (const n of listData) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hhr-menu-row-btn";

      const portrait = document.createElement("div");
      portrait.className = "hhr-worker-thumb";
      portrait.appendChild(img(`assets/sprites/animals/${n.species}.png`, n.name, "hhr-worker-species"));
      if (n.hatId && n.hatId !== "none") {
        const hat = img(`assets/sprites/hats/${n.hatId}.png`, n.hatId, "hhr-worker-hat");
        hat.style.setProperty("--hat-head-offset", String(getHeadTopOffset(n.species)));
        portrait.appendChild(hat);
      }

      const copy = document.createElement("div");
      copy.className = "hhr-menu-card-copy";
      const nm = document.createElement("strong");
      nm.textContent = n.name;
      const job =
        n.workFloorIndex !== null
          ? t("menu.work_label", { floor: n.workFloorIndex })
          : t("neighbor.unemployed");
      const meta = document.createElement("small");
      meta.textContent = `${t("menu.home_label", { floor: n.homeFloorIndex })} / ${job}`;
      const dream = document.createElement("small");
      dream.textContent = `${t("neighbor.dream_job")}: ${gm.getDreamJobName(n)}`;
      copy.append(nm, meta, dream);

      btn.append(portrait, copy);
      btn.addEventListener("click", () => {
        const home = gm.getFloor(n.homeFloorIndex);
        if (home) jumpToFloor(home, true);
      });
      list.appendChild(btn);
    }
    bodyEl.appendChild(list);
  };

  const renderLevelsView = () => {
    const rideActive = isElevatorRideActive?.() ?? false;
    if (rideActive && swapMode) {
      swapMode = false;
      swapFirstFloorIndex = null;
    }

    const swapBtn = document.createElement("button");
    swapBtn.type = "button";
    swapBtn.className = `hhr-mini-btn${swapMode ? " is-amber" : " is-green"}`;
    swapBtn.dataset.action = "toggle-swap-floors";
    swapBtn.textContent = swapMode ? t("synergy.swap_cancel") : t("synergy.swap_btn");
    swapBtn.disabled = rideActive;
    if (rideActive) {
      swapBtn.title = t("synergy.swap_busy");
    }
    swapBtn.addEventListener("click", () => {
      if (isElevatorRideActive?.()) {
        AudioManager.getInstance().playError();
        showStatus(t("synergy.swap_busy"));
        return;
      }
      AudioManager.getInstance().playTap();
      swapMode = !swapMode;
      swapFirstFloorIndex = null;
      renderBody();
    });

    bodyEl.appendChild(makeSubHeader(t("menu.levels"), swapBtn));

    if (rideActive) {
      const busy = document.createElement("p");
      busy.className = "hhr-swap-hint";
      busy.textContent = t("synergy.swap_busy");
      bodyEl.appendChild(busy);
    } else if (swapMode) {
      const hint = document.createElement("p");
      hint.className = "hhr-swap-hint";
      if (swapFirstFloorIndex !== null) {
        const sel = gm.getFloor(swapFirstFloorIndex);
        hint.textContent = t("synergy.swap_pick_2", {
          floor: swapFirstFloorIndex,
          name: sel?.name ?? "",
        });
      } else {
        hint.textContent = t("synergy.swap_pick");
      }
      bodyEl.appendChild(hint);
    }

    const floors = [...gm.getState().floors].sort((a, b) => b.floorIndex - a.floorIndex);
    const list = document.createElement("div");
    list.className = "hhr-menu-list";

    for (const floor of floors) {
      const btn = document.createElement("button");
      btn.type = "button";
      const isSelected = swapMode && swapFirstFloorIndex === floor.floorIndex;
      btn.className = `hhr-menu-row-btn${isSelected ? " is-swap-selected" : ""}`;
      btn.dataset.levelRow = String(floor.floorIndex);

      const thumb = document.createElement("div");
      thumb.className = "hhr-floor-num-tag";
      thumb.textContent = `F${floor.floorIndex}`;

      const copy = document.createElement("div");
      copy.className = "hhr-menu-card-copy";
      const nm = document.createElement("strong");
      nm.textContent = floor.name;
      const meta = document.createElement("small");
      if (floor.constructionRemainingSec > 0) {
        meta.textContent = `${t("menu.building_tag")} (${Math.ceil(floor.constructionRemainingSec)}s)`;
      } else if (floor.type === "residential") {
        meta.textContent = `${t("cat.residential")} - ${floor.residentIds.length}/4`;
      } else if (gm.isCommercialFloor(floor)) {
        const workers = floor.workerIds.filter(Boolean).length;
        meta.textContent = `${t(`cat.${floor.type}` as Parameters<typeof t>[0])} - ${workers}/3`;
      } else {
        meta.textContent = floor.type === "lobby" ? t("hud.arrivals") : t("hud.cargo_bay");
      }
      copy.append(nm, meta);

      const synergies = getFloorSynergies(gm.getState().floors, floor.floorIndex);
      if (synergies.length > 0) {
        const synWrap = document.createElement("div");
        synWrap.className = "hhr-synergy-strip";
        for (const s of synergies) {
          const pill = document.createElement("span");
          pill.className = "hhr-synergy-pill";
          pill.textContent = t(s.rule.labelKey);
          synWrap.appendChild(pill);
        }
        copy.appendChild(synWrap);
      }

      btn.append(thumb, copy);
      btn.addEventListener("click", () => {
        if (!swapMode) {
          jumpToFloor(floor, true);
          return;
        }
        if (floor.floorIndex < 1) {
          AudioManager.getInstance().playError();
          showStatus(t("synergy.swap_pick"));
          return;
        }
        if (isElevatorRideActive?.()) {
          swapMode = false;
          swapFirstFloorIndex = null;
          AudioManager.getInstance().playError();
          showStatus(t("synergy.swap_busy"));
          renderBody();
          return;
        }
        if (swapFirstFloorIndex === null) {
          swapFirstFloorIndex = floor.floorIndex;
          AudioManager.getInstance().playTap();
          renderBody();
          return;
        }
        if (swapFirstFloorIndex === floor.floorIndex) {
          swapFirstFloorIndex = null;
          AudioManager.getInstance().playTap();
          renderBody();
          return;
        }
        const a = swapFirstFloorIndex;
        const b = floor.floorIndex;
        if (gm.swapFloors(a, b)) {
          AudioManager.getInstance().playPerfect();
          showStatus(t("synergy.swap_done", { a, b }));
        }
        swapMode = false;
        swapFirstFloorIndex = null;
        renderBody();
      });
      list.appendChild(btn);
    }
    bodyEl.appendChild(list);
  };

  const renderAlbumView = () => {
    const state = gm.getState();
    bodyEl.appendChild(makeSubHeader(t("menu.album")));

    const speciesSeen = new Set(state.neighbors.map((n) => n.species));
    const sec1 = document.createElement("div");
    sec1.className = "hhr-section-label";
    sec1.textContent = `${t("menu.album_species")} (${t("menu.unlocked_count", { have: speciesSeen.size, total: ALL_SPECIES.length })})`;
    bodyEl.appendChild(sec1);

    const spGrid = document.createElement("div");
    spGrid.className = "hhr-album-grid";
    for (const sp of ALL_SPECIES) {
      const cell = document.createElement("div");
      cell.className = `hhr-album-cell${speciesSeen.has(sp) ? "" : " is-locked"}`;
      cell.appendChild(img(`assets/sprites/animals/${sp}.png`, sp));
      spGrid.appendChild(cell);
    }
    bodyEl.appendChild(spGrid);

    const hatsOnly = HAT_CATALOG.filter((h) => h.id !== "none");
    const ownedHats = hatsOnly.filter((h) => state.unlockedHats.includes(h.id)).length;
    const sec2 = document.createElement("div");
    sec2.className = "hhr-section-label";
    sec2.textContent = `${t("menu.album_hats")} (${t("menu.unlocked_count", { have: ownedHats, total: hatsOnly.length })})`;
    bodyEl.appendChild(sec2);

    const hatGrid = document.createElement("div");
    hatGrid.className = "hhr-album-grid";
    for (const h of hatsOnly) {
      const owned = state.unlockedHats.includes(h.id);
      const cell = document.createElement("div");
      cell.className = `hhr-album-cell${owned ? "" : " is-locked"}`;
      cell.appendChild(img(`assets/sprites/hats/${h.id}.png`, t(h.nameKey)));
      hatGrid.appendChild(cell);
    }
    bodyEl.appendChild(hatGrid);

    const ownedDecor = state.unlockedDecor.length;
    const sec3 = document.createElement("div");
    sec3.className = "hhr-section-label";
    sec3.textContent = `${t("menu.album_decor")} (${t("menu.unlocked_count", { have: ownedDecor, total: DECOR_CATALOG.length })})`;
    bodyEl.appendChild(sec3);

    const decGrid = document.createElement("div");
    decGrid.className = "hhr-album-grid";
    for (const d of DECOR_CATALOG) {
      const owned = state.unlockedDecor.includes(d.id);
      const cell = document.createElement("div");
      cell.className = `hhr-album-cell${owned ? "" : " is-locked"}`;
      cell.appendChild(img(`assets/sprites/decor/${d.id}.png`, t(d.nameKey)));
      decGrid.appendChild(cell);
    }
    bodyEl.appendChild(decGrid);

    // Step 18: Souvenir Stamps collected from visiting ?guest= Tourists
    const stamps = gm.getSouvenirStamps();
    const sec4 = document.createElement("div");
    sec4.className = "hhr-section-label";
    sec4.textContent = `${t("menu.album_stamps")} (${stamps.length})`;
    bodyEl.appendChild(sec4);

    if (stamps.length === 0) {
      const empty = document.createElement("div");
      empty.className = "hhr-menu-hint";
      empty.textContent = t("album.stamps_empty");
      bodyEl.appendChild(empty);
    } else {
      const stampList = document.createElement("div");
      stampList.className = "hhr-stamp-list";
      for (const st of stamps) {
        const card = document.createElement("div");
        card.className = "hhr-stamp-card";
        const av = img(`assets/sprites/animals/${st.species}.png`, st.guestName);
        av.className = "hhr-stamp-av";
        const info = document.createElement("div");
        info.className = "hhr-stamp-copy";
        const top = document.createElement("strong");
        top.textContent = `${st.guestName} • ${st.floorName}`;
        const q = document.createElement("small");
        q.textContent = `"${st.phrase}"`;
        info.append(top, q);
        card.append(av, info);
        stampList.appendChild(card);
      }
      bodyEl.appendChild(stampList);
    }
  };

  const renderConnectView = () => {
    const state = gm.getState();
    bodyEl.appendChild(makeSubHeader(t("menu.connect")));

    const rows: Array<[string, string]> = [
      [t("menu.stat_coins"), gm.getCoins().toFormattedString()],
      [t("menu.stat_deliveries"), String(state.elevatorDeliveries)],
      [t("menu.stat_minigames"), String(state.minigamesCompleted)],
      [t("menu.stat_vips"), String(state.vipsDelivered)],
      [t("menu.stat_floors"), String(gm.getBuiltFloorCount())],
      [t("menu.stat_neighbors"), String(state.neighbors.length)],
      [t("menu.stat_speed"), `Lv.${state.elevatorSpeedLevel}`],
    ];

    const list = document.createElement("div");
    list.className = "hhr-menu-list";
    for (const [k, v] of rows) {
      const card = document.createElement("div");
      card.className = "hhr-menu-card";
      const lbl = document.createElement("span");
      lbl.textContent = k;
      const val = document.createElement("strong");
      val.className = "hhr-gold-val";
      val.textContent = v;
      card.append(lbl, val);
      list.appendChild(card);
    }
    bodyEl.appendChild(list);
  };

  const renderInventoryView = () => {
    const state = gm.getState();
    bodyEl.appendChild(makeSubHeader(t("menu.inventory")));

    const hatsOwned = state.unlockedHats.filter((h) => h !== "none").length;
    const decorOwned = state.unlockedDecor.length;
    const managers = state.floors.filter((f) => f.hasManager).length;
    const autoStock = state.floors.filter((f) => f.autoStockEnabled).length;

    const list = document.createElement("div");
    list.className = "hhr-menu-list";
    const rows: Array<[string, string]> = [
      [t("menu.inv_hats"), `${hatsOwned}/${HAT_CATALOG.length - 1}`],
      [t("menu.inv_decor"), `${decorOwned}/${DECOR_CATALOG.length}`],
      [t("menu.inv_managers"), String(managers)],
      [t("menu.inv_autostock"), String(autoStock)],
    ];
    for (const [k, v] of rows) {
      const card = document.createElement("div");
      card.className = "hhr-menu-card";
      const lbl = document.createElement("span");
      lbl.textContent = k;
      const val = document.createElement("strong");
      val.className = "hhr-gold-val";
      val.textContent = v;
      card.append(lbl, val);
      list.appendChild(card);
    }
    bodyEl.appendChild(list);
  };

  const renderDailyGiftView = () => {
    bodyEl.appendChild(makeSubHeader(t("daily.title")));
    const canClaim = gm.canClaimDailyLogin();
    const activeDay = gm.getDailyLoginPreviewDay();
    const state = gm.getState();

    const streak = document.createElement("div");
    streak.className = "hhr-menu-hint";
    streak.textContent = t("menu.daily_streak", { day: activeDay });
    bodyEl.appendChild(streak);

    const grid = document.createElement("div");
    grid.className = "hhr-daily-grid";
    for (let d = 1; d <= 7; d++) {
      const reward = GameManager.getDailyLoginReward(d);
      const cell = document.createElement("div");
      const isCurrent = d === activeDay;
      const isPast =
        (!canClaim && d <= state.dailyLogin.streakDay) || (canClaim && d < activeDay);
      cell.className = `hhr-daily-cell${isCurrent && canClaim ? " is-current" : ""}${isPast ? " is-claimed" : ""}${d === 7 ? " is-day7" : ""}`;

      const dayLbl = document.createElement("strong");
      dayLbl.textContent = t("daily.day", { day: d });
      const iconRow = document.createElement("div");
      iconRow.className = "hhr-daily-icons";
      iconRow.appendChild(img("assets/sprites/icons/crystal.png", "Crystal"));
      iconRow.appendChild(img("assets/sprites/icons/coin.png", "Coin"));
      const rw = document.createElement("small");
      rw.className = "hhr-daily-reward";
      rw.append(
        createInlineCurrency("crystal", reward.crystals, { prefix: "+" }),
        createInlineCurrency("coin", reward.coins, { prefix: "+" }),
      );
      cell.append(dayLbl, iconRow, rw);
      grid.appendChild(cell);
    }
    bodyEl.appendChild(grid);

    const claimBtn = document.createElement("button");
    claimBtn.type = "button";
    claimBtn.className = `hhr-btn-primary${canClaim ? "" : " is-disabled"}`;
    claimBtn.dataset.action = "claim-daily";
    claimBtn.disabled = !canClaim;
    claimBtn.textContent = canClaim ? t("daily.claim") : t("menu.daily_claimed");
    claimBtn.addEventListener("click", () => {
      const reward = gm.claimDailyLogin();
      if (reward) {
        AudioManager.getInstance().playPerfect();
        AudioManager.getInstance().haptic(18);
        showStatus(
          `${t("daily.day", { day: reward.day })}: +${Math.floor(reward.crystals)} ${t("hud.crystals")} / +${Math.floor(reward.coins)} ${t("hud.coins")}!`,
        );
        renderBottomBar();
        renderBody();
      }
    });
    bodyEl.appendChild(claimBtn);
  };

  const renderTowerTalkView = () => {
    const markBtn = document.createElement("button");
    markBtn.type = "button";
    markBtn.className = "hhr-mini-btn";
    markBtn.textContent = t("menu.mark_read");
    markBtn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      gm.markAllTowerTalkRead();
      renderBody();
    });
    bodyEl.appendChild(makeSubHeader(t("towertalk.title"), markBtn));

    const posts = gm.getState().towerTalk;
    if (posts.length === 0) {
      const empty = document.createElement("div");
      empty.className = "hhr-empty-card";
      empty.textContent = t("menu.empty_towertalk");
      bodyEl.appendChild(empty);
      return;
    }

    const list = document.createElement("div");
    list.className = "hhr-menu-list";
    for (const post of posts) {
      const card = document.createElement("div");
      card.className = "hhr-menu-card hhr-talk-card";

      const avatar = document.createElement("div");
      avatar.className = "hhr-talk-avatar";
      const spPath =
        post.authorSpecies === "mayor_cat"
          ? "assets/sprites/icons/mission_portrait.png"
          : `assets/sprites/animals/${post.authorSpecies}.png`;
      avatar.appendChild(img(spPath, post.authorName));

      const copy = document.createElement("div");
      copy.className = "hhr-menu-card-copy";
      const head = document.createElement("div");
      head.className = "hhr-talk-head";
      const author = document.createElement("strong");
      author.textContent = post.authorName;
      const time = document.createElement("small");
      time.textContent = formatTimestamp(post.timestampMs);
      head.append(author, time);

      const text = document.createElement("p");
      text.className = "hhr-talk-text";
      text.textContent = post.customText
        ? post.customText
        : post.textKey
          ? t(post.textKey as Parameters<typeof t>[0], post.params)
          : "";
      copy.append(head, text);

      if (typeof post.floorIndex === "number") {
        const floor = gm.getFloor(post.floorIndex);
        if (floor) {
          const jump = document.createElement("button");
          jump.type = "button";
          jump.className = "hhr-mini-btn";
          jump.textContent = `F${floor.floorIndex} ${floor.name}`;
          jump.addEventListener("click", () => jumpToFloor(floor, false));
          copy.appendChild(jump);
        }
      }

      card.append(avatar, copy);
      list.appendChild(card);
    }
    bodyEl.appendChild(list);
  };

  const renderMissionsView = () => {
    bodyEl.appendChild(makeSubHeader(t("menu.missions")));
    const missions = gm.getState().missions;
    if (missions.length === 0) {
      const empty = document.createElement("div");
      empty.className = "hhr-empty-card";
      empty.textContent = t("menu.mission_empty");
      bodyEl.appendChild(empty);
      return;
    }

    const list = document.createElement("div");
    list.className = "hhr-menu-list";
    for (const m of missions) {
      const card = document.createElement("div");
      card.className = `hhr-menu-card${m.completed && !m.claimed ? " is-ready" : ""}`;

      const copy = document.createElement("div");
      copy.className = "hhr-menu-card-copy";
      const title = document.createElement("strong");
      title.textContent = t(m.titleKey as Parameters<typeof t>[0]);
      const desc = document.createElement("small");
      desc.textContent = t(m.descKey as Parameters<typeof t>[0], m.params);
      const prog = document.createElement("div");
      prog.className = "hhr-menu-prog-wrap";
      const bar = document.createElement("div");
      bar.className = "hhr-stock-bar";
      const fill = document.createElement("div");
      fill.className = "hhr-stock-bar-fill";
      fill.style.width = `${Math.min(100, Math.round((m.progress / Math.max(1, m.targetCount)) * 100))}%`;
      bar.appendChild(fill);
      const ptxt = document.createElement("span");
      ptxt.textContent = t("menu.mission_progress", { progress: m.progress, target: m.targetCount });
      prog.append(bar, ptxt);
      copy.append(title, desc, prog);

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `hhr-mini-btn${m.completed && !m.claimed ? " is-green" : ""}`;
      if (m.claimed) {
        btn.textContent = t("menu.mission_claimed");
        btn.disabled = true;
      } else if (m.completed) {
        btn.append(
          `${t("menu.mission_claim")} `,
          createInlineCurrency("crystal", m.rewardCrystals, { prefix: "+" }),
        );
        btn.addEventListener("click", () => {
          const reward = gm.claimMission(m.id);
          if (reward) {
            AudioManager.getInstance().playPerfect();
            showStatus(
              `+${Math.floor(reward.coins)} ${t("hud.coins")} / +${Math.floor(reward.crystals)} ${t("hud.crystals")}!`,
            );
            renderTopBar();
            renderBottomBar();
            renderBody();
          }
        });
      } else {
        btn.append(
          createInlineCurrency("coin", m.rewardCoins, { prefix: "+" }),
          " ",
          createInlineCurrency("crystal", m.rewardCrystals, { prefix: "+" }),
        );
        btn.disabled = true;
      }

      card.append(copy, btn);
      list.appendChild(card);
    }
    bodyEl.appendChild(list);
  };

  const renderSettingsView = () => {
    const s = gm.getState().settings;
    bodyEl.appendChild(makeSubHeader(t("settings.title")));

    // Mayor Cat header badge (also anchors Step 10.5 combo later without visual hints)
    const aboutHead = document.createElement("div");
    aboutHead.className = "hhr-settings-hero";
    const mayorImg = img("assets/sprites/icons/mission_portrait.png", "Mayor Cat");
    mayorImg.dataset.settingsPortrait = "mayor_cat";
    mayorImg.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      combo.handlePortraitTap();
    });
    const heroText = document.createElement("div");
    heroText.className = "hhr-menu-card-copy";
    const heroTitle = document.createElement("strong");
    heroTitle.textContent = t("app.title");
    const heroVer = document.createElement("small");
    heroVer.textContent = APP_VERSION;
    heroText.append(heroTitle, heroVer);
    aboutHead.append(mayorImg, heroText);
    bodyEl.appendChild(aboutHead);

    const helpSettingsBtn = document.createElement("button");
    helpSettingsBtn.type = "button";
    helpSettingsBtn.className = "hhr-mini-btn is-amber hhr-settings-help-btn";
    helpSettingsBtn.dataset.action = "open-help";
    helpSettingsBtn.textContent = `?  ${t("help.button_label")}`;
    helpSettingsBtn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      openHelpModal({ modalManager });
    });
    bodyEl.appendChild(helpSettingsBtn);

    // Language EN / ES / FR live switcher
    const langLbl = document.createElement("div");
    langLbl.className = "hhr-section-label";
    langLbl.textContent = t("settings.language");
    bodyEl.appendChild(langLbl);

    const langRow = document.createElement("div");
    langRow.className = "hhr-lang-row";
    const langs: Array<{ code: SupportedLanguage; label: string }> = [
      { code: "en", label: "EN" },
      { code: "es", label: "ES" },
      { code: "fr", label: "FR" },
    ];
    for (const l of langs) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `hhr-tab-btn${s.language === l.code ? " is-active" : ""}`;
      btn.dataset.langBtn = l.code;
      btn.textContent = l.label;
      btn.addEventListener("click", () => {
        AudioManager.getInstance().playTap();
        gm.updateSettings({ language: l.code });
      });
      langRow.appendChild(btn);
    }
    bodyEl.appendChild(langRow);

    // Audio Sliders (BGM / SFX)
    const makeSlider = (labelText: string, val: number, onChange: (v: number) => void) => {
      const row = document.createElement("label");
      row.className = "hhr-setting-slider";
      const top = document.createElement("div");
      top.className = "hhr-setting-slider-top";
      const name = document.createElement("span");
      name.textContent = labelText;
      const pct = document.createElement("strong");
      pct.textContent = `${Math.round(val * 100)}%`;
      top.append(name, pct);

      const input = document.createElement("input");
      input.type = "range";
      input.min = "0";
      input.max = "100";
      input.value = String(Math.round(val * 100));
      input.addEventListener("input", () => {
        const next = Math.max(0, Math.min(1, Number(input.value) / 100));
        pct.textContent = `${Math.round(next * 100)}%`;
        onChange(next);
      });
      row.append(top, input);
      return row;
    };

    bodyEl.appendChild(
      makeSlider(t("settings.bgm"), s.bgmVolume, (v) => gm.updateSettings({ bgmVolume: v })),
    );
    bodyEl.appendChild(
      makeSlider(t("settings.sfx"), s.sfxVolume, (v) => gm.updateSettings({ sfxVolume: v })),
    );

    // Step 17: Tower Radio 4-station picker
    const radioGroup = document.createElement("div");
    radioGroup.className = "hhr-settings-group";
    const radioLabel = document.createElement("div");
    radioLabel.className = "hhr-settings-group-label";
    radioLabel.textContent = t("settings.radio_label");
    const radioRow = document.createElement("div");
    radioRow.className = "hhr-radio-row";
    const activeStation = s.radioStation ?? AudioManager.getInstance().getRadioStation();
    const radioButtons: HTMLButtonElement[] = [];
    for (const stationId of ALL_RADIO_STATIONS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `hhr-tab-btn${activeStation === stationId ? " is-active" : ""}`;
      btn.dataset.radioBtn = stationId;
      btn.textContent = t(`radio.${stationId}`);
      btn.addEventListener("click", () => {
        AudioManager.getInstance().playTap();
        void AudioManager.getInstance().setRadioStation(stationId);
        gm.updateSettings({ radioStation: stationId });
        for (const rb of radioButtons) {
          rb.classList.toggle("is-active", rb.dataset.radioBtn === stationId);
        }
        showStatus(t("radio.now_playing", { station: t(`radio.${stationId}`) }));
      });
      radioButtons.push(btn);
      radioRow.appendChild(btn);
    }
    radioGroup.append(radioLabel, radioRow);
    bodyEl.appendChild(radioGroup);

    // Step 17: Season Preview (QA) override picker
    const seasonGroup = document.createElement("div");
    seasonGroup.className = "hhr-settings-group";
    const seasonLabel = document.createElement("div");
    seasonLabel.className = "hhr-settings-group-label";
    seasonLabel.textContent = t("settings.season_label");
    const seasonRow = document.createElement("div");
    seasonRow.className = "hhr-season-row";
    const activeSeasonPreview: SeasonId | null = s.seasonPreview ?? SkyWeatherSystem.getInstance().getSeasonOverride();
    const seasonOpts: Array<{ value: SeasonId | null; labelKey: "season.auto" | "season.spring" | "season.summer" | "season.autumn" | "season.winter" }> = [
      { value: null, labelKey: "season.auto" },
      ...ALL_SEASONS.map((sid) => ({ value: sid, labelKey: `season.${sid}` as const })),
    ];
    const seasonButtons: HTMLButtonElement[] = [];
    for (const opt of seasonOpts) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `hhr-tab-btn${activeSeasonPreview === opt.value ? " is-active" : ""}`;
      btn.dataset.seasonBtn = opt.value ?? "auto";
      btn.textContent = t(opt.labelKey);
      btn.addEventListener("click", () => {
        AudioManager.getInstance().playTap();
        SkyWeatherSystem.getInstance().setSeasonOverride(opt.value);
        gm.updateSettings({ seasonPreview: opt.value });
        const resolved = SkyWeatherSystem.getInstance().getSeason();
        gm.ensureSeasonalBulletinPost(resolved);
        for (const sb of seasonButtons) {
          sb.classList.toggle("is-active", sb.dataset.seasonBtn === (opt.value ?? "auto"));
        }
        showStatus(`${t(`season.${resolved}`)}!`);
      });
      seasonButtons.push(btn);
      seasonRow.appendChild(btn);
    }
    seasonGroup.append(seasonLabel, seasonRow);
    bodyEl.appendChild(seasonGroup);

    // Boolean Toggles
    const toggles: Array<{
      key: "hapticsEnabled" | "reducedMotion" | "batterySaver30Fps" | "largeModalText" | "newsFlashEnabled";
      label: string;
    }> = [
      { key: "hapticsEnabled", label: t("settings.haptics") },
      { key: "reducedMotion", label: t("settings.reduced_motion") },
      { key: "batterySaver30Fps", label: t("settings.battery_saver") },
      { key: "largeModalText", label: t("settings.large_text") },
      { key: "newsFlashEnabled", label: t("settings.news_flash") },
    ];
    const toggleGrid = document.createElement("div");
    toggleGrid.className = "hhr-menu-list";
    for (const tg of toggles) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hhr-toggle-row";
      btn.dataset.settingToggle = tg.key;
      const lbl = document.createElement("span");
      lbl.textContent = tg.label;
      const pill = document.createElement("strong");
      const on = Boolean(s[tg.key]);
      pill.className = `hhr-toggle-pill${on ? " is-on" : ""}`;
      pill.textContent = on ? "ON" : "OFF";
      btn.append(lbl, pill);
      btn.addEventListener("click", () => {
        AudioManager.getInstance().playTap();
        const nextVal = !gm.getState().settings[tg.key];
        gm.updateSettings({ [tg.key]: nextVal });
        pill.className = `hhr-toggle-pill${nextVal ? " is-on" : ""}`;
        pill.textContent = nextVal ? "ON" : "OFF";
      });
      toggleGrid.appendChild(btn);
    }
    bodyEl.appendChild(toggleGrid);

    // Save / Export (Test Offline +2h moved into hidden DevCheatModal in Step 10.5)
    const actionsRow = document.createElement("div");
    actionsRow.className = "hhr-settings-actions";

    const saveBtn = document.createElement("button");
    saveBtn.type = "button";
    saveBtn.className = "hhr-mini-btn is-green";
    saveBtn.textContent = t("settings.save_now");
    saveBtn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      gm.saveManager.saveNow();
      showStatus(t("settings.saved"));
    });

    const exportBtn = document.createElement("button");
    exportBtn.type = "button";
    exportBtn.className = "hhr-mini-btn";
    exportBtn.dataset.action = "export-save";
    exportBtn.textContent = t("settings.export_save");
    exportBtn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      const json = gm.saveManager.exportSaveString();
      exportedJsonText = json;
      try {
        const blob = new Blob([json], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = SAVE_BACKUP_FILENAME;
        a.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch {
        // Fallback textarea below still lets players copy JSON cleanly
      }
      showStatus(t("menu.export_ready"));
      renderBody();
    });

    actionsRow.append(saveBtn, exportBtn);
    bodyEl.appendChild(actionsRow);

    if (exportedJsonText !== null) {
      const expWrap = document.createElement("div");
      expWrap.className = "hhr-json-box";
      const area = document.createElement("textarea");
      area.readOnly = true;
      area.rows = 3;
      area.value = exportedJsonText;
      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "hhr-mini-btn";
      copyBtn.textContent = t("menu.copy_json");
      copyBtn.addEventListener("click", () => {
        area.select();
        navigator.clipboard?.writeText(exportedJsonText ?? "").catch(() => {});
        showStatus(t("menu.copied"));
      });
      expWrap.append(area, copyBtn);
      bodyEl.appendChild(expWrap);
    }

    // JSON Import Box
    const impLbl = document.createElement("div");
    impLbl.className = "hhr-section-label";
    impLbl.textContent = t("settings.import_save");
    bodyEl.appendChild(impLbl);

    const impWrap = document.createElement("div");
    impWrap.className = "hhr-json-box";
    const impArea = document.createElement("textarea");
    impArea.rows = 2;
    impArea.placeholder = t("menu.import_placeholder");
    impArea.value = importDraft;
    impArea.addEventListener("input", () => {
      importDraft = impArea.value;
    });

    const impBtns = document.createElement("div");
    impBtns.className = "hhr-json-btns";

    const loadBtn = document.createElement("button");
    loadBtn.type = "button";
    loadBtn.className = "hhr-mini-btn is-green";
    loadBtn.dataset.action = "import-save";
    loadBtn.textContent = t("menu.import_apply");
    loadBtn.addEventListener("click", () => {
      const res = gm.saveManager.importSaveString(impArea.value);
      if (res.ok) {
        AudioManager.getInstance().playPerfect();
        importDraft = "";
        showStatus(t("status.save_imported"));
        renderTopBar();
        renderBottomBar();
        renderBody();
      } else {
        AudioManager.getInstance().playError();
        showStatus(t("status.save_invalid"));
      }
    });

    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "application/json,.json";
    fileInput.hidden = true;
    fileInput.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      file
        .text()
        .then((txt) => {
          impArea.value = txt;
          importDraft = txt;
          const res = gm.saveManager.importSaveString(txt);
          if (res.ok) {
            AudioManager.getInstance().playPerfect();
            importDraft = "";
            showStatus(t("status.save_imported"));
            renderTopBar();
            renderBottomBar();
            renderBody();
          } else {
            AudioManager.getInstance().playError();
            showStatus(t("status.save_invalid"));
          }
        })
        .catch(() => {
          AudioManager.getInstance().playError();
          showStatus(t("status.save_invalid"));
        });
    });

    const fileBtn = document.createElement("button");
    fileBtn.type = "button";
    fileBtn.className = "hhr-mini-btn";
    fileBtn.textContent = t("menu.import_file");
    fileBtn.addEventListener("click", () => fileInput.click());

    impBtns.append(loadBtn, fileBtn, fileInput);
    impWrap.append(impArea, impBtns);
    bodyEl.appendChild(impWrap);

    // 2-step Normal Reset Save
    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.className = `hhr-mini-btn hhr-reset-btn${resetArmed ? " is-danger" : ""}`;
    resetBtn.dataset.action = "reset-save";
    resetBtn.textContent = resetArmed ? t("settings.reset_confirm") : t("settings.reset_save");
    resetBtn.addEventListener("click", () => {
      if (!resetArmed) {
        AudioManager.getInstance().playError();
        resetArmed = true;
        resetBtn.classList.add("is-danger");
        resetBtn.textContent = t("settings.reset_confirm");
        return;
      }
      resetArmed = false;
      gm.saveManager.resetSave();
      AudioManager.getInstance().playTap();
      showStatus(t("menu.reset_done"));
      renderTopBar();
      renderBottomBar();
      renderBody();
    });
    bodyEl.appendChild(resetBtn);

    // Credits & About
    const aboutCard = document.createElement("div");
    aboutCard.className = "hhr-credits-box";
    const aboutTitle = document.createElement("strong");
    aboutTitle.textContent = t("settings.about");
    const aboutBody = document.createElement("small");
    aboutBody.textContent = t("menu.credits_body", { version: APP_VERSION });
    const verFooter = document.createElement("span");
    verFooter.className = "hhr-version-footer";
    verFooter.dataset.versionLabel = APP_VERSION;
    verFooter.textContent = APP_VERSION;
    verFooter.addEventListener("pointerdown", (e) => {
      e.stopPropagation();
      combo.startVersionHold();
    });
    const cancelHold = () => combo.cancelVersionHold();
    verFooter.addEventListener("pointerup", cancelHold);
    verFooter.addEventListener("pointercancel", cancelHold);
    verFooter.addEventListener("pointerleave", cancelHold);
    verFooter.addEventListener("contextmenu", (e) => e.preventDefault());
    aboutCard.append(aboutTitle, aboutBody, verFooter);
    bodyEl.appendChild(aboutCard);
  };

  const renderBody = () => {
    bodyEl.innerHTML = "";
    switch (activeView) {
      case "grid":
        renderGridView();
        break;
      case "achievements":
        renderAchievementsView();
        break;
      case "quick_jump":
        renderQuickJumpView();
        break;
      case "settings":
        renderSettingsView();
        break;
      case "neighbors":
        renderNeighborsView();
        break;
      case "levels":
        renderLevelsView();
        break;
      case "album":
        renderAlbumView();
        break;
      case "connect":
        renderConnectView();
        break;
      case "inventory":
        renderInventoryView();
        break;
      case "daily_gift":
        renderDailyGiftView();
        break;
      case "towertalk":
        renderTowerTalkView();
        break;
      case "missions":
        renderMissionsView();
        break;
    }
    if (statusMsg) {
      toastEl.textContent = statusMsg;
      toastEl.hidden = false;
    }
  };

  const renderAll = () => {
    renderTopBar();
    renderBody();
    renderBottomBar();
  };

  if (initialView === "towertalk") {
    gm.markAllTowerTalkRead();
  } else if (initialView === "achievements") {
    gm.checkAchievements();
  }
  renderAll();

  // Track active finger/mouse press inside the menu so background ambient sales
  // NEVER destroy a DOM button between pointerdown and click!
  let pointerDownInside = false;
  let pendingRefresh = false;

  const updateBadgesAndStatsInPlace = () => {
    const state = gm.getState();
    const popEl = topBarEl.querySelector<HTMLElement>('[data-menu-stat="population"] span');
    if (popEl) popEl.textContent = String(state.neighbors.length);
    const floorEl = topBarEl.querySelector<HTMLElement>('[data-menu-stat="floors"] span');
    if (floorEl) floorEl.textContent = String(gm.getBuiltFloorCount());

    const barSpans = bottomBarEl.querySelectorAll<HTMLElement>(".hhr-currency-pill span");
    if (barSpans[0]) barSpans[0].textContent = gm.getCoins().toFormattedString();
    if (barSpans[1]) barSpans[1].textContent = String(gm.getCrystals());

    const unread = state.unreadTowerTalkCount;
    const talkTile = bodyEl.querySelector<HTMLElement>('[data-menu-tile="towertalk"] .hhr-tile-frame');
    if (talkTile) {
      const oldBadge = talkTile.querySelector(".hhr-tile-badge");
      if (unread > 0) {
        if (oldBadge) {
          oldBadge.textContent = String(Math.min(99, unread));
        } else {
          const b = document.createElement("span");
          b.className = "hhr-tile-badge is-red";
          b.textContent = String(Math.min(99, unread));
          talkTile.appendChild(b);
        }
      } else {
        oldBadge?.remove();
      }
    }
  };

  const onPointerDownRoot = () => {
    pointerDownInside = true;
  };
  const onStrayClickRoot = (event: MouseEvent) => {
    const target = event.target as HTMLElement | null;
    if (
      target?.closest(
        "[data-settings-portrait='mayor_cat'], [data-menu-stat='floors'], [data-version-label]",
      )
    ) {
      return;
    }
    combo.handleStrayTap();
  };
  const onPointerUpRoot = () => {
    pointerDownInside = false;
    if (pendingRefresh) {
      pendingRefresh = false;
      updateBadgesAndStatsInPlace();
      if (activeView === "connect" || activeView === "daily_gift" || activeView === "achievements" || activeView === "missions") {
        renderBody();
      }
    }
  };
  root.addEventListener("pointerdown", onPointerDownRoot);
  root.addEventListener("click", onStrayClickRoot);
  root.addEventListener("pointerup", onPointerUpRoot);
  root.addEventListener("pointercancel", onPointerUpRoot);

  const onStateRefresh = () => {
    updateBadgesAndStatsInPlace();
    // Never wipe the 9-grid or Settings DOM tree during ambient sales!
    if (activeView === "grid" || activeView === "settings") {
      return;
    }
    if (pointerDownInside) {
      pendingRefresh = true;
      return;
    }
    if (activeView === "connect" || activeView === "towertalk") {
      renderBody();
    }
  };

  const offState = gm.on("stateChanged", onStateRefresh);
  const offCoins = gm.on("coinsChanged", () => {
    const barSpans = bottomBarEl.querySelectorAll<HTMLElement>(".hhr-currency-pill span");
    if (barSpans[0]) barSpans[0].textContent = gm.getCoins().toFormattedString();
    if (activeView === "connect" && !pointerDownInside) renderBody();
  });
  const offCrystals = gm.on("crystalsChanged", () => {
    updateBadgesAndStatsInPlace();
    if ((activeView === "achievements" || activeView === "missions" || activeView === "daily_gift") && !pointerDownInside) {
      renderBody();
    }
  });
  const offLang = I18n.onLanguageChanged(renderAll);

  modalManager.push({
    id: "main_menu_grid",
    element: root,
    dismissOnBackdrop: false,
    onClose: () => {
      combo.destroy();
      root.removeEventListener("pointerdown", onPointerDownRoot);
      root.removeEventListener("click", onStrayClickRoot);
      root.removeEventListener("pointerup", onPointerUpRoot);
      root.removeEventListener("pointercancel", onPointerUpRoot);
      if (statusTimer !== null) window.clearTimeout(statusTimer);
      offState();
      offCoins();
      offCrystals();
      offLang();
    },
  });
}
