import { AssetLoader } from "../engine/AssetLoader";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { I18n, t } from "../systems/I18n";
import type { ModalManager } from "./ModalManager";

export interface OpenStoreSubMenuOptions {
  modalManager: ModalManager;
  onSpawnVip?: () => boolean;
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

/**
 * Store Sub-Menu matching reference 5891.png:
 * - Top header bar: Population, "Store", Floor Count
 * - Purple promo card ("Check out the latest offers!", green "Shop Now", cozy collage)
 * - 3-over-2 blue-beveled grid: Elevators, Exchange, Neighbors (3C), Levels (5C), VIPs (4C)
 * - Bottom bar: Coins [+], Crystals [+], Red [X]
 */
export function openStoreSubMenu(options: OpenStoreSubMenuOptions): void {
  const { modalManager, onSpawnVip, onToast } = options;
  const gm = GameManager.getInstance();

  const root = document.createElement("div");
  root.className = "hhr-screen-modal hhr-store-screen";

  let statusText: string | null = null;
  let statusTimer: number | null = null;
  let pulseGrid = false;
  let pulseTimer: number | null = null;

  const setStatus = (msg: string) => {
    statusText = msg;
    if (statusTimer !== null) window.clearTimeout(statusTimer);
    render();
    statusTimer = window.setTimeout(() => {
      statusText = null;
      statusTimer = null;
      render();
    }, 2200);
    onToast?.(msg);
  };

  const makeStoreTile = (opts: {
    id: string;
    label: string;
    sublabel: string;
    iconEl: HTMLElement;
    costText?: string;
    disabled?: boolean;
    onClick: () => void;
  }): HTMLButtonElement => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `hhr-menu-tile hhr-store-tile${opts.disabled ? " is-muted" : ""}`;
    btn.dataset.storeTile = opts.id;

    const frame = document.createElement("div");
    frame.className = "hhr-tile-frame";
    frame.appendChild(opts.iconEl);
    if (opts.costText) {
      const badge = document.createElement("span");
      badge.className = "hhr-tile-price-badge";
      badge.textContent = opts.costText;
      frame.appendChild(badge);
    }
    btn.appendChild(frame);

    const lbl = document.createElement("span");
    lbl.className = "hhr-tile-label";
    lbl.textContent = opts.label;
    btn.appendChild(lbl);

    const sub = document.createElement("span");
    sub.className = "hhr-tile-sublabel";
    sub.textContent = opts.sublabel;
    btn.appendChild(sub);

    btn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      opts.onClick();
    });
    return btn;
  };

  const render = () => {
    root.innerHTML = "";
    const state = gm.getState();

    // Top Header Bar (5891.png)
    const topBar = document.createElement("header");
    topBar.className = "hhr-screen-topbar";

    const popPill = document.createElement("div");
    popPill.className = "hhr-stat-pill";
    popPill.appendChild(img("assets/sprites/icons/person.png", "Neighbors"));
    const popVal = document.createElement("span");
    popVal.textContent = String(state.neighbors.length);
    popPill.appendChild(popVal);

    const title = document.createElement("h2");
    title.className = "hhr-screen-title";
    title.textContent = t("store.title");

    const floorPill = document.createElement("div");
    floorPill.className = "hhr-stat-pill";
    floorPill.appendChild(img("assets/sprites/icons/building.png", "Floors"));
    const floorVal = document.createElement("span");
    floorVal.textContent = String(gm.getBuiltFloorCount());
    floorPill.appendChild(floorVal);

    topBar.append(popPill, title, floorPill);
    root.appendChild(topBar);

    // Main body
    const body = document.createElement("div");
    body.className = "hhr-store-body";

    // Purple Promo Card (5891.png)
    const promo = document.createElement("section");
    promo.className = "hhr-store-promo";

    const promoLeft = document.createElement("div");
    promoLeft.className = "hhr-store-promo-copy";
    const promoHeading = document.createElement("p");
    promoHeading.textContent = t("store.promo_title");
    promoLeft.appendChild(promoHeading);

    const shopBtn = document.createElement("button");
    shopBtn.type = "button";
    shopBtn.className = "hhr-store-promo-cta";
    shopBtn.textContent = t("store.promo_cta");
    shopBtn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      pulseGrid = true;
      if (pulseTimer !== null) window.clearTimeout(pulseTimer);
      pulseTimer = window.setTimeout(() => {
        pulseGrid = false;
        pulseTimer = null;
        render();
      }, 900);
      const offer = gm.getExchangeCoinOffer(2).toFormattedString();
      setStatus(t("store.promo_tip", { coins: offer }));
    });
    promoLeft.appendChild(shopBtn);

    const promoArt = document.createElement("div");
    promoArt.className = "hhr-store-promo-art";
    promoArt.appendChild(img("assets/sprites/elevator/elevator_cab.png", "Elevator", "hhr-promo-cab"));
    promoArt.appendChild(img("assets/sprites/animals/cat_orange.png", "Cat", "hhr-promo-cat"));
    promoArt.appendChild(img("assets/sprites/animals/frog_green.png", "Frog", "hhr-promo-shiba"));
    promoArt.appendChild(img("assets/sprites/icons/crystal.png", "Crystal", "hhr-promo-crystal"));
    promoArt.appendChild(img("assets/sprites/icons/coin.png", "Coin", "hhr-promo-coin"));

    promo.append(promoLeft, promoArt);
    body.appendChild(promo);

    // 3-over-2 Grid (5891.png)
    const gridWrap = document.createElement("div");
    gridWrap.className = `hhr-store-grid-wrap${pulseGrid ? " is-highlighted" : ""}`;

    const row1 = document.createElement("div");
    row1.className = "hhr-store-row hhr-store-row-3";

    const elevLevel = Math.max(1, state.elevatorSpeedLevel);
    const elevCost = gm.getElevatorUpgradeCost();
    const elevMax = elevLevel >= 10;
    const elevIcon = document.createElement("div");
    elevIcon.className = "hhr-tile-icon-box";
    elevIcon.appendChild(img("assets/sprites/elevator/elevator_cab.png", "Elevator", "hhr-tile-img-tall"));
    row1.appendChild(
      makeStoreTile({
        id: "elevators",
        label: t("store.elevators"),
        sublabel: elevMax
          ? t("store.elevators_max")
          : t("store.elevators_sub", { level: elevLevel, next: elevLevel + 1, cost: elevCost }),
        costText: elevMax ? "MAX" : `${elevCost}C`,
        iconEl: elevIcon,
        disabled: elevMax,
        onClick: () => {
          if (elevMax) {
            setStatus(t("store.elevators_max"));
            return;
          }
          const res = gm.upgradeElevatorSpeed();
          if (res.ok) {
            AudioManager.getInstance().playPerfect();
            AudioManager.getInstance().haptic(14);
            setStatus(t("store.bought_elevator", { level: res.level }));
          } else {
            AudioManager.getInstance().playError();
            setStatus(t("com.need_crystals", { cost: res.cost }));
          }
        },
      }),
    );

    const exCoins = gm.getExchangeCoinOffer(2);
    const exIcon = document.createElement("div");
    exIcon.className = "hhr-tile-icon-pair";
    exIcon.appendChild(img("assets/sprites/icons/crystal.png", "Crystals", "hhr-tile-img-sm"));
    const arrowSpan = document.createElement("span");
    arrowSpan.className = "hhr-exchange-arrow";
    arrowSpan.textContent = "->";
    exIcon.appendChild(arrowSpan);
    exIcon.appendChild(img("assets/sprites/icons/coin.png", "Coins", "hhr-tile-img-sm"));
    row1.appendChild(
      makeStoreTile({
        id: "exchange",
        label: t("store.exchange"),
        sublabel: t("store.exchange_sub", { coins: exCoins.toFormattedString() }),
        costText: "2C",
        iconEl: exIcon,
        onClick: () => {
          const gained = gm.exchangeCrystalsForCoins(2);
          if (gained) {
            AudioManager.getInstance().playPerfect();
            AudioManager.getInstance().haptic(12);
            setStatus(t("store.bought_exchange", { coins: gained.toFormattedString() }));
          } else {
            AudioManager.getInstance().playError();
            setStatus(t("com.need_crystals", { cost: 2 }));
          }
        },
      }),
    );

    const nbrIcon = document.createElement("div");
    nbrIcon.className = "hhr-tile-icon-pair";
    nbrIcon.appendChild(img("assets/sprites/animals/cat_orange.png", "Cat", "hhr-tile-img-char"));
    nbrIcon.appendChild(img("assets/sprites/animals/fox_red.png", "Fox", "hhr-tile-img-char"));
    const hasApt = gm.hasOpenApartmentSlot();
    row1.appendChild(
      makeStoreTile({
        id: "neighbors",
        label: t("store.neighbors"),
        sublabel: t("store.neighbors_sub"),
        costText: "3C",
        iconEl: nbrIcon,
        disabled: !hasApt,
        onClick: () => {
          if (!gm.hasOpenApartmentSlot()) {
            AudioManager.getInstance().playError();
            setStatus(t("store.need_apt"));
            return;
          }
          const created = gm.buyStoreNeighbor(3);
          if (created) {
            AudioManager.getInstance().playPerfect();
            AudioManager.getInstance().haptic(14);
            setStatus(t("store.bought_neighbor", { name: created.name }));
          } else {
            AudioManager.getInstance().playError();
            setStatus(t("com.need_crystals", { cost: 3 }));
          }
        },
      }),
    );

    const row2 = document.createElement("div");
    row2.className = "hhr-store-row hhr-store-row-2";

    const buildFloor = gm.getOldestConstructingFloor();
    const lvlIcon = document.createElement("div");
    lvlIcon.className = "hhr-tile-icon-box";
    lvlIcon.appendChild(img("assets/sprites/icons/building.png", "Levels", "hhr-tile-img-md"));
    row2.appendChild(
      makeStoreTile({
        id: "levels",
        label: t("store.levels"),
        sublabel: buildFloor ? t("store.levels_sub") : t("store.levels_none"),
        costText: "5C",
        iconEl: lvlIcon,
        disabled: !buildFloor,
        onClick: () => {
          if (!gm.getOldestConstructingFloor()) {
            AudioManager.getInstance().playError();
            setStatus(t("store.need_build"));
            return;
          }
          const finished = gm.buyStoreLevelFinish(5);
          if (finished) {
            AudioManager.getInstance().playPerfect();
            AudioManager.getInstance().haptic(16);
            setStatus(t("store.bought_level", { floor: finished.name }));
          } else {
            AudioManager.getInstance().playError();
            setStatus(t("com.need_crystals", { cost: 5 }));
          }
        },
      }),
    );

    const vipIcon = document.createElement("div");
    vipIcon.className = "hhr-tile-icon-box";
    vipIcon.appendChild(img("assets/sprites/animals/vip_celebrity.png", "VIPs", "hhr-tile-img-tall"));
    row2.appendChild(
      makeStoreTile({
        id: "vips",
        label: t("store.vips"),
        sublabel: t("store.vips_sub"),
        costText: "4C",
        iconEl: vipIcon,
        onClick: () => {
          if (gm.getCrystals() < 4) {
            AudioManager.getInstance().playError();
            setStatus(t("com.need_crystals", { cost: 4 }));
            return;
          }
          if (!onSpawnVip) {
            AudioManager.getInstance().playError();
            setStatus(t("store.lobby_full"));
            return;
          }
          const spawned = onSpawnVip();
          if (spawned) {
            gm.spendCrystals(4);
            AudioManager.getInstance().playPerfect();
            AudioManager.getInstance().haptic(16);
            setStatus(t("store.bought_vip"));
          } else {
            AudioManager.getInstance().playError();
            setStatus(t("store.lobby_full"));
          }
        },
      }),
    );

    gridWrap.append(row1, row2);
    body.appendChild(gridWrap);

    if (statusText) {
      const toast = document.createElement("div");
      toast.className = "hhr-menu-inline-toast";
      toast.textContent = statusText;
      body.appendChild(toast);
    }

    root.appendChild(body);

    // Bottom Currency Bar + Red [X] (5891.png)
    const bottomBar = document.createElement("footer");
    bottomBar.className = "hhr-screen-bottombar";

    const coinsPill = document.createElement("div");
    coinsPill.className = "hhr-currency-pill";
    coinsPill.appendChild(img("assets/sprites/icons/coin.png", "Coins"));
    const coinsText = document.createElement("span");
    coinsText.textContent = gm.getCoins().toFormattedString();
    coinsPill.appendChild(coinsText);
    const coinsPlus = document.createElement("button");
    coinsPlus.type = "button";
    coinsPlus.className = "hhr-plus-btn";
    coinsPlus.textContent = "+";
    coinsPlus.setAttribute("aria-label", t("store.exchange"));
    coinsPlus.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      const gained = gm.exchangeCrystalsForCoins(2);
      if (gained) {
        AudioManager.getInstance().playPerfect();
        setStatus(t("store.bought_exchange", { coins: gained.toFormattedString() }));
      } else {
        AudioManager.getInstance().playError();
        setStatus(t("com.need_crystals", { cost: 2 }));
      }
    });
    coinsPill.appendChild(coinsPlus);

    const crystalPill = document.createElement("div");
    crystalPill.className = "hhr-currency-pill";
    crystalPill.appendChild(img("assets/sprites/icons/crystal.png", "Crystals"));
    const crystalText = document.createElement("span");
    crystalText.textContent = String(gm.getCrystals());
    crystalPill.appendChild(crystalText);
    const crystalPlus = document.createElement("button");
    crystalPlus.type = "button";
    crystalPlus.className = "hhr-plus-btn";
    crystalPlus.textContent = "+";
    crystalPlus.setAttribute("aria-label", t("menu.daily_gift"));
    crystalPlus.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      modalManager.pop();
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

    bottomBar.append(coinsPill, crystalPill, closeBtn);
    root.appendChild(bottomBar);
  };

  render();

  const updateStoreStatsInPlace = () => {
    const barSpans = root.querySelectorAll<HTMLElement>(".hhr-currency-pill span");
    if (barSpans[0]) barSpans[0].textContent = gm.getCoins().toFormattedString();
    if (barSpans[1]) barSpans[1].textContent = String(gm.getCrystals());
    const statPills = root.querySelectorAll<HTMLElement>(".hhr-stat-pill span");
    if (statPills[0]) statPills[0].textContent = String(gm.getState().neighbors.length);
    if (statPills[1]) statPills[1].textContent = String(gm.getBuiltFloorCount());
  };

  let pointerDownInside = false;
  const onDown = () => {
    pointerDownInside = true;
  };
  const onUp = () => {
    pointerDownInside = false;
  };
  root.addEventListener("pointerdown", onDown);
  root.addEventListener("pointerup", onUp);
  root.addEventListener("pointercancel", onUp);

  const offState = gm.on("stateChanged", () => {
    updateStoreStatsInPlace();
  });
  const offCoins = gm.on("coinsChanged", () => {
    const barSpans = root.querySelectorAll<HTMLElement>(".hhr-currency-pill span");
    if (barSpans[0]) barSpans[0].textContent = gm.getCoins().toFormattedString();
  });
  const offCrystals = gm.on("crystalsChanged", () => {
    updateStoreStatsInPlace();
    if (!pointerDownInside) render();
  });
  const offLang = I18n.onLanguageChanged(render);

  modalManager.push({
    id: "store_sub_menu",
    element: root,
    dismissOnBackdrop: false,
    onClose: () => {
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointerup", onUp);
      root.removeEventListener("pointercancel", onUp);
      if (statusTimer !== null) window.clearTimeout(statusTimer);
      if (pulseTimer !== null) window.clearTimeout(pulseTimer);
      offState();
      offCoins();
      offCrystals();
      offLang();
    },
  });
}
