import { FLOOR_HEADER_COLORS } from "../config/ThemeConstants";
import { BigNumber } from "../models/BigNumber";
import type { CommercialCategory, FloorData } from "../models/GameTypes";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { I18n, t, type LocaleKey } from "../systems/I18n";
import type { ModalInstance, ModalManager } from "./ModalManager";

type BuildChoice = "residential" | CommercialCategory;

const COMMERCIAL_CATEGORIES: ReadonlyArray<{
  id: CommercialCategory;
  labelKey: LocaleKey;
  synKey: LocaleKey;
  color: string;
}> = [
  { id: "food", labelKey: "cat.food", synKey: "build.syn_food", color: FLOOR_HEADER_COLORS.food },
  { id: "service", labelKey: "cat.service", synKey: "build.syn_service", color: FLOOR_HEADER_COLORS.service },
  { id: "recreation", labelKey: "cat.recreation", synKey: "build.syn_recreation", color: FLOOR_HEADER_COLORS.recreation },
  { id: "retail", labelKey: "cat.retail", synKey: "build.syn_retail", color: FLOOR_HEADER_COLORS.retail },
  { id: "entertainment", labelKey: "cat.entertainment", synKey: "build.syn_entertainment", color: FLOOR_HEADER_COLORS.entertainment },
] as const;

export interface AddLevelModalOptions {
  modalManager: ModalManager;
  onBuilt: (floor: FloorData) => void;
}

/**
 * Lightweight vanilla HTML/CSS modal inside #modal-root letting the player choose
 * Residential Apartment vs Commercial (5-category picker for synergy planning).
 * Unsubscribes all listeners strictly in `onClose()`.
 */
export function openAddLevelModal(options: AddLevelModalOptions): void {
  const { modalManager, onBuilt } = options;
  const gm = GameManager.getInstance();
  const audio = AudioManager.getInstance();

  const buildLock = gm.getTutorialBuildLock();
  let selected: BuildChoice = buildLock === "commercial" ? "food" : "residential";
  const cleanups: Array<() => void> = [];

  const card = document.createElement("div");
  card.className = "hhr-modal hhr-add-level-modal";

  const render = () => {
    const builtCount = gm.getBuiltFloorCount();
    const cost = BigNumber.floorCost(builtCount);
    const coins = gm.getCoins();
    const canAfford = coins.gte(cost);
    const lock = gm.getTutorialBuildLock();
    if (lock === "residential" && selected !== "residential") {
      selected = "residential";
    } else if (lock === "commercial" && selected === "residential") {
      selected = "food";
    }

    card.innerHTML = "";

    // Header with title + Red [X] close button
    const header = document.createElement("div");
    header.className = "hhr-modal-header";

    const title = document.createElement("h2");
    title.className = "hhr-modal-title";
    title.textContent = t("build.title");

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "hhr-btn-close";
    closeBtn.setAttribute("aria-label", t("menu.close"));
    closeBtn.textContent = "X";
    const onCloseClick = () => {
      audio.playTap();
      modalManager.pop();
    };
    closeBtn.addEventListener("click", onCloseClick);

    header.append(title, closeBtn);
    card.appendChild(header);

    // Cost summary row
    const costRow = document.createElement("div");
    costRow.className = "hhr-cost-banner";
    const costTxt = document.createElement("span");
    costTxt.textContent = t("build.cost", { cost: cost.toFormattedString() });
    const balTxt = document.createElement("span");
    balTxt.className = canAfford ? "hhr-bal-ok" : "hhr-bal-low";
    balTxt.textContent = `${coins.toFormattedString()} ${t("hud.coins")}`;
    costRow.append(costTxt, balTxt);
    card.appendChild(costRow);

    if (lock) {
      const hint = document.createElement("div");
      hint.className = "hhr-res-status";
      hint.dataset.tutorialBuildLock = lock;
      hint.textContent =
        lock === "residential"
          ? t("tut.step.0")
          : t("tut.step.2.build");
      card.appendChild(hint);
    }

    // Section 1: Residential Apartment
    const resLocked = lock === "commercial";
    const resBtn = document.createElement("button");
    resBtn.type = "button";
    resBtn.disabled = resLocked;
    resBtn.className = `hhr-build-option${selected === "residential" ? " is-selected" : ""}${resLocked ? " is-locked" : ""}`;
    resBtn.dataset.buildChoice = "residential";
    resBtn.style.setProperty("--opt-color", FLOOR_HEADER_COLORS.residential);
    resBtn.innerHTML = `
      <span class="hhr-opt-swatch"></span>
      <span class="hhr-opt-copy">
        <strong>${t("cat.residential")}</strong>
        <small>${t("build.residential_desc")}</small>
      </span>
    `;
    resBtn.addEventListener("click", () => {
      if (resLocked) return;
      audio.playTap();
      selected = "residential";
      render();
    });
    card.appendChild(resBtn);

    // Section 2: Commercial 5-category picker
    const commLocked = lock === "residential";
    const commLabel = document.createElement("div");
    commLabel.className = "hhr-section-label";
    commLabel.textContent = `${t("build.commercial")} — ${t("build.commercial_desc")}`;
    card.appendChild(commLabel);

    const grid = document.createElement("div");
    grid.className = "hhr-category-grid";
    for (const cat of COMMERCIAL_CATEGORIES) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.disabled = commLocked;
      btn.dataset.buildChoice = cat.id;
      btn.className = `hhr-build-option is-compact${selected === cat.id ? " is-selected" : ""}${commLocked ? " is-locked" : ""}`;
      btn.style.setProperty("--opt-color", cat.color);
      btn.innerHTML = `
        <span class="hhr-opt-swatch"></span>
        <span class="hhr-opt-copy">
          <strong>${t(cat.labelKey)}</strong>
          <small>${t(cat.synKey)}</small>
        </span>
      `;
      btn.addEventListener("click", () => {
        if (commLocked) return;
        audio.playTap();
        selected = cat.id;
        render();
      });
      grid.appendChild(btn);
    }
    card.appendChild(grid);

    // Primary Build button
    const actionBtn = document.createElement("button");
    actionBtn.type = "button";
    actionBtn.className = `hhr-btn-primary${canAfford ? "" : " is-disabled"}`;
    actionBtn.disabled = !canAfford;
    actionBtn.textContent = canAfford
      ? `${t("build.build_btn")} (${cost.toFormattedString()})`
      : t("build.not_enough");
    actionBtn.addEventListener("click", () => {
      if (!canAfford) {
        audio.playError();
        return;
      }
      const activeLock = gm.getTutorialBuildLock();
      const targetChoice: BuildChoice =
        activeLock === "residential"
          ? "residential"
          : activeLock === "commercial" && selected === "residential"
            ? "food"
            : selected;
      const created = gm.buildFloor(targetChoice);
      if (!created) {
        audio.playError();
        return;
      }
      audio.playBuild();
      audio.haptic(20);
      modalManager.pop();
      onBuilt(created);
    });
    card.appendChild(actionBtn);
  };

  render();

  const offCoins = gm.on("coinsChanged", render);
  const offLang = I18n.onLanguageChanged(render);
  cleanups.push(offCoins, offLang);

  const instance: ModalInstance = {
    id: "add-level-modal",
    element: card,
    onClose: () => {
      for (const off of cleanups) off();
      cleanups.length = 0;
    },
  };

  modalManager.push(instance);
}
