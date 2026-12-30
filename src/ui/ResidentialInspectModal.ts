import { DECOR_CATALOG, HAT_CATALOG } from "../config/CosmeticCatalog";
import { COMPANION_CATALOG } from "../data/visualCatalog";
import { AssetLoader } from "../engine/AssetLoader";
import { getHeadTopOffset } from "../entities/NPCEntity";
import type { CommercialCategory, DecorSlot, FloorData, NeighborData } from "../models/GameTypes";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { I18n, t } from "../systems/I18n";
import { getFloorSynergies } from "../systems/SynergySystem";
import {
  getPocketItemCatalogEntry,
  getSnackCatalogItem,
  getTasteTier,
  HAPPINESS_MAX_LEVEL,
  isSnackDiscovered,
  SNACK_CATALOG,
  xpForNextHappinessLevel,
} from "../systems/SocialSystem";
import { openCompatibilityModal } from "./CompatibilityModal";
import { createInlineCurrency } from "./CurrencyUI";
import type { ModalManager } from "./ModalManager";

export interface OpenResidentialInspectOptions {
  modalManager: ModalManager;
  floorIndex: number;
  initialTab?: "neighbors" | "decorate";
  onToast?: (msg: string) => void;
}

const SKILL_KEYS: ReadonlyArray<{ key: CommercialCategory; label: string }> = [
  { key: "food", label: "F" },
  { key: "service", label: "S" },
  { key: "recreation", label: "Rc" },
  { key: "retail", label: "Rt" },
  { key: "entertainment", label: "E" },
];

const DECOR_SLOTS: ReadonlyArray<{ slot: DecorSlot; labelKey: "res.slot_wall" | "res.slot_floor" | "res.slot_accent" }> = [
  { slot: "wall", labelKey: "res.slot_wall" },
  { slot: "floor", labelKey: "res.slot_floor" },
  { slot: "accent", labelKey: "res.slot_accent" },
];

/**
 * Inspect modal for Residential floors:
 * - Inline floor rename button
 * - Tab 1 ("NEIGHBORS"): species+hat sprite, Dream Job, 5 skills, Couple/Roommates badge,
 *   compact 5-Hat wardrobe picker, and safe 2-tap Move Out button (`GameManager.evictNeighbor(id)`)
 * - Tab 2 ("DECORATE"): all 9 decor items grouped by slot with live canvas updates
 * - Red [X] close button strictly unsubscribing all EventBus & DOM listeners
 */
export function openResidentialInspectModal(options: OpenResidentialInspectOptions): void {
  const { modalManager, floorIndex, onToast } = options;
  const gm = GameManager.getInstance();

  let activeTab: "neighbors" | "decorate" = options.initialTab ?? "neighbors";
  let renaming = false;
  let confirmEvictId: string | null = null;
  let statusMessage: string | null = null;
  let statusTimer: number | null = null;

  const root = document.createElement("div");
  root.className = "hhr-modal hhr-res-modal";

  const showInlineStatus = (msg: string) => {
    statusMessage = msg;
    if (statusTimer !== null) window.clearTimeout(statusTimer);
    render();
    statusTimer = window.setTimeout(() => {
      statusMessage = null;
      statusTimer = null;
      render();
    }, 1800);
    onToast?.(msg);
  };

  const renderNeighborPreview = (neighbor: NeighborData): HTMLElement => {
    const wrap = document.createElement("div");
    wrap.className = "hhr-nbr-portrait";

    const speciesImg = document.createElement("img");
    speciesImg.className = "hhr-nbr-species";
    speciesImg.src = AssetLoader.resolveAssetUrl(`assets/sprites/animals/${neighbor.species}.png`);
    speciesImg.alt = neighbor.name;
    wrap.appendChild(speciesImg);

    if (neighbor.hatId && neighbor.hatId !== "none") {
      const hatImg = document.createElement("img");
      hatImg.className = "hhr-nbr-hat";
      hatImg.src = AssetLoader.resolveAssetUrl(`assets/sprites/hats/${neighbor.hatId}.png`);
      hatImg.alt = neighbor.hatId;
      // Match canvas head offset scaled 2x inside 32x44 preview box
      const topOffsetPx = getHeadTopOffset(neighbor.species);
      hatImg.style.setProperty("--hat-head-offset", String(topOffsetPx));
      wrap.appendChild(hatImg);
    }

    return wrap;
  };

  const renderHeader = (floor: FloorData): HTMLElement => {
    const header = document.createElement("div");
    header.className = "hhr-modal-header hhr-res-header";

    if (renaming) {
      const form = document.createElement("form");
      form.className = "hhr-rename-form";

      const input = document.createElement("input");
      input.type = "text";
      input.className = "hhr-rename-input";
      input.maxLength = 18;
      input.value = floor.name;
      input.placeholder = t("res.rename_placeholder");
      input.setAttribute("aria-label", t("neighbor.rename"));

      const saveBtn = document.createElement("button");
      saveBtn.type = "submit";
      saveBtn.className = "hhr-mini-btn is-green";
      saveBtn.textContent = t("res.save");

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "hhr-mini-btn";
      cancelBtn.textContent = t("res.cancel");

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (gm.renameFloor(floorIndex, input.value)) {
          AudioManager.getInstance().playTap();
          AudioManager.getInstance().haptic(8);
        }
        renaming = false;
        render();
      });
      cancelBtn.addEventListener("click", () => {
        renaming = false;
        render();
      });
      input.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          renaming = false;
          render();
        }
      });

      form.append(input, saveBtn, cancelBtn);
      header.appendChild(form);
      window.setTimeout(() => input.focus(), 0);
    } else {
      const titleGroup = document.createElement("div");
      titleGroup.className = "hhr-res-title-group";

      const title = document.createElement("h2");
      title.className = "hhr-modal-title";
      title.textContent = `F${floor.floorIndex} ${floor.name}`;

      const renameBtn = document.createElement("button");
      renameBtn.type = "button";
      renameBtn.className = "hhr-mini-btn hhr-rename-btn";
      renameBtn.textContent = t("neighbor.rename");
      renameBtn.addEventListener("click", () => {
        AudioManager.getInstance().playTap();
        renaming = true;
        render();
      });

      titleGroup.append(title, renameBtn);
      header.appendChild(titleGroup);
    }

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "hhr-btn-close";
    closeBtn.textContent = "X";
    closeBtn.setAttribute("aria-label", t("menu.close"));
    closeBtn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      modalManager.pop();
    });
    header.appendChild(closeBtn);

    return header;
  };

  const renderTabs = (): HTMLElement => {
    const bar = document.createElement("div");
    bar.className = "hhr-tab-bar";

    const nbrTab = document.createElement("button");
    nbrTab.type = "button";
    nbrTab.className = `hhr-tab-btn${activeTab === "neighbors" ? " is-active" : ""}`;
    nbrTab.textContent = t("tab.neighbors");
    nbrTab.addEventListener("click", () => {
      if (activeTab === "neighbors") return;
      AudioManager.getInstance().playTap();
      activeTab = "neighbors";
      confirmEvictId = null;
      render();
    });

    const decTab = document.createElement("button");
    decTab.type = "button";
    decTab.className = `hhr-tab-btn${activeTab === "decorate" ? " is-active" : ""}`;
    decTab.textContent = t("tab.decorate");
    decTab.addEventListener("click", () => {
      if (activeTab === "decorate") return;
      AudioManager.getInstance().playTap();
      activeTab = "decorate";
      confirmEvictId = null;
      render();
    });

    bar.append(nbrTab, decTab);
    return bar;
  };

  const renderNeighborsTab = (floor: FloorData): HTMLElement => {
    const wrap = document.createElement("div");
    wrap.className = "hhr-res-section";
    const state = gm.getState();

    const residents = floor.residentIds
      .map((id) => gm.getNeighbor(id))
      .filter((n): n is NeighborData => Boolean(n));

    if (residents.length === 0) {
      const empty = document.createElement("div");
      empty.className = "hhr-empty-card";
      const et = document.createElement("strong");
      et.textContent = t("res.empty_title");
      const ed = document.createElement("p");
      ed.textContent = t("res.empty_desc");
      empty.append(et, ed);
      wrap.appendChild(empty);
      return wrap;
    }

    for (const neighbor of residents) {
      const card = document.createElement("div");
      card.className = "hhr-nbr-card";

      const topRow = document.createElement("div");
      topRow.className = "hhr-nbr-top";
      topRow.appendChild(renderNeighborPreview(neighbor));

      const meta = document.createElement("div");
      meta.className = "hhr-nbr-meta";

      const nameLine = document.createElement("div");
      nameLine.className = "hhr-nbr-name-line";
      const nameEl = document.createElement("strong");
      nameEl.textContent = neighbor.name;

      const relBadge = document.createElement("span");
      relBadge.className = `hhr-rel-badge is-${neighbor.relationshipStatus}`;
      relBadge.textContent =
        neighbor.relationshipStatus === "couple"
          ? `♥ ${t("neighbor.couple")}`
          : neighbor.relationshipStatus === "roommates"
            ? t("neighbor.roommates")
            : t("res.single");

      const persBadge = document.createElement("span");
      persBadge.className = "hhr-personality-pill";
      persBadge.textContent = t(`personality.${neighbor.personality}` as Parameters<typeof t>[0]);

      nameLine.append(nameEl, relBadge, persBadge);

      const jobLine = document.createElement("div");
      jobLine.className = "hhr-nbr-sub";
      jobLine.textContent = `${t("neighbor.dream_job")}: ${gm.getDreamJobName(neighbor)}`;
      if (neighbor.dreamJobActive) {
        const dBadge = document.createElement("span");
        dBadge.className = "hhr-dream-pip";
        dBadge.textContent = t("res.active_badge");
        jobLine.appendChild(dBadge);
      }

      // Step 13A Happiness Level & XP Bar + Favorite +5% work bonus
      const happyRow = document.createElement("div");
      happyRow.className = "hhr-happy-row";
      const lvLabel = document.createElement("span");
      lvLabel.className = "hhr-happy-lv";
      lvLabel.textContent = t("social.happiness_lv", { lv: neighbor.happinessLevel });
      const bar = document.createElement("div");
      bar.className = "hhr-happy-bar";
      const fill = document.createElement("div");
      fill.className = "hhr-happy-fill";
      const needed = xpForNextHappinessLevel(neighbor.happinessLevel);
      const pct =
        neighbor.happinessLevel >= HAPPINESS_MAX_LEVEL
          ? 100
          : Math.min(100, Math.round((neighbor.happinessXp / needed) * 100));
      fill.style.width = `${pct}%`;
      bar.appendChild(fill);
      happyRow.append(lvLabel, bar);
      if ((neighbor.favoriteWorkBonus ?? 0) > 0) {
        const favPip = document.createElement("span");
        favPip.className = "hhr-fav-bonus-pip";
        favPip.textContent = t("social.fav_bonus");
        happyRow.appendChild(favPip);
      }

      const skillsLine = document.createElement("div");
      skillsLine.className = "hhr-skill-chips";
      for (const sk of SKILL_KEYS) {
        const chip = document.createElement("span");
        chip.className = "hhr-skill-chip";
        chip.textContent = `${sk.label}:${neighbor.skills[sk.key]}`;
        skillsLine.appendChild(chip);
      }

      meta.append(nameLine, jobLine, happyRow, skillsLine);
      topRow.appendChild(meta);
      card.appendChild(topRow);

      // Step 13A Pocket Items tray
      const pocketLabel = document.createElement("div");
      pocketLabel.className = "hhr-section-label";
      pocketLabel.textContent = t("social.pocket_items");
      card.appendChild(pocketLabel);

      const pocketRow = document.createElement("div");
      pocketRow.className = "hhr-pocket-row";
      if (neighbor.pocketItems.length === 0) {
        const hint = document.createElement("span");
        hint.className = "hhr-pocket-hint";
        hint.textContent = t("social.pocket_hint");
        pocketRow.appendChild(hint);
      } else {
        for (const pId of neighbor.pocketItems) {
          const pMeta = getPocketItemCatalogEntry(pId);
          const chip = document.createElement("div");
          chip.className = "hhr-pocket-chip";
          chip.title = t(pMeta.nameKey as Parameters<typeof t>[0]);
          const pImg = document.createElement("img");
          pImg.src = AssetLoader.resolveAssetUrl(pMeta.spritePath);
          pImg.alt = t(pMeta.nameKey as Parameters<typeof t>[0]);
          const pTxt = document.createElement("small");
          pTxt.textContent = t(pMeta.nameKey as Parameters<typeof t>[0]);
          chip.append(pImg, pTxt);
          pocketRow.appendChild(chip);
        }
      }
      card.appendChild(pocketRow);

      // Step 13A Cozy Snack Feeding Tray (uses Pantry first, else buys directly from built Food floor)
      const snackLabel = document.createElement("div");
      snackLabel.className = "hhr-section-label";
      snackLabel.textContent = t("social.feed");
      card.appendChild(snackLabel);

      const hasFood = gm.hasBuiltFoodFloor();
      const snackGrid = document.createElement("div");
      snackGrid.className = "hhr-snack-grid";
      for (const sItem of SNACK_CATALOG) {
        const ownedQty = gm.getSnackCount(sItem.id);
        const discovered = isSnackDiscovered(neighbor.tasteProfile, sItem.id);
        const tier = discovered ? getTasteTier(neighbor.tasteProfile, sItem.id) : null;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `hhr-snack-btn${tier ? ` is-${tier}` : ""}`;
        btn.dataset.feedSnack = sItem.id;
        btn.dataset.neighborId = neighbor.id;
        btn.title = t(sItem.nameKey as Parameters<typeof t>[0]);

        const badge = document.createElement("span");
        badge.className = "hhr-snack-badge";
        badge.textContent =
          tier === "favorite"
            ? "★"
            : tier === "like"
              ? "♥"
              : tier === "dislike"
                ? "~"
                : tier === "worst"
                  ? "!"
                  : "?";
        btn.appendChild(badge);

        const sImg = document.createElement("img");
        sImg.src = AssetLoader.resolveAssetUrl(sItem.spritePath);
        sImg.alt = t(sItem.nameKey as Parameters<typeof t>[0]);
        btn.appendChild(sImg);

        const costEl = document.createElement("small");
        if (ownedQty > 0) {
          costEl.textContent = `x${ownedQty}`;
        } else {
          costEl.appendChild(createInlineCurrency("coin", sItem.costCoins));
        }
        btn.appendChild(costEl);

        btn.disabled = ownedQty <= 0 && !hasFood;
        btn.addEventListener("click", () => {
          const res = gm.buyAndFeedSnack(neighbor.id, sItem.id);
          if (!res.ok) {
            AudioManager.getInstance().playError();
            if (res.reason === "no_food_floor") {
              showInlineStatus(t("social.need_food_floor"));
            } else {
              showInlineStatus(t("res.not_enough_coins", { cost: sItem.costCoins }));
            }
            return;
          }
          const out = res.outcome!;
          if (out.tier === "favorite") {
            AudioManager.getInstance().playPerfect();
            AudioManager.getInstance().haptic(18);
          } else if (out.tier === "like") {
            AudioManager.getInstance().playCoin();
            AudioManager.getInstance().haptic(10);
          } else {
            AudioManager.getInstance().playTap();
          }
          const sMeta = getSnackCatalogItem(out.snackId);
          let msg = `${neighbor.name}: "${t(out.quoteKey as Parameters<typeof t>[0], {
            snack: t(sMeta.nameKey as Parameters<typeof t>[0]),
          })}"`;
          if (out.giftedItems.length > 0) {
            const pMeta = getPocketItemCatalogEntry(out.giftedItems[0]);
            msg += ` • ${t("social.pocket_gifted", {
              name: neighbor.name,
              item: t(pMeta.nameKey as Parameters<typeof t>[0]),
            })}`;
          }
          showInlineStatus(msg);
        });

        snackGrid.appendChild(btn);
      }
      card.appendChild(snackGrid);

      // Dedicated wrapped action row: Compatibility Matcher + 2-tap Move Out
      const actionRow = document.createElement("div");
      actionRow.className = "hhr-nbr-actions";

      if (state.neighbors.length >= 2) {
        const compatBtn = document.createElement("button");
        compatBtn.type = "button";
        compatBtn.className = "hhr-mini-btn is-amber hhr-match-btn";
        compatBtn.dataset.action = "open-compat";
        const hImg = document.createElement("img");
        hImg.src = AssetLoader.resolveAssetUrl("assets/sprites/icons/heart_pink.png");
        hImg.alt = "";
        hImg.className = "hhr-btn-inline-icon";
        hImg.draggable = false;
        const mLbl = document.createElement("span");
        mLbl.textContent = t("social.compat_btn");
        compatBtn.append(hImg, mLbl);
        compatBtn.addEventListener("click", () => {
          AudioManager.getInstance().playTap();
          openCompatibilityModal({
            modalManager,
            initialAId: neighbor.id,
          });
        });
        actionRow.appendChild(compatBtn);
      }

      const isConfirm = confirmEvictId === neighbor.id;
      const evictBtn = document.createElement("button");
      evictBtn.type = "button";
      evictBtn.className = `hhr-mini-btn hhr-evict-btn${isConfirm ? " is-danger" : ""}`;
      evictBtn.textContent = isConfirm
        ? t("res.confirm_evict", { name: neighbor.name })
        : t("neighbor.evict");
      evictBtn.addEventListener("click", () => {
        if (confirmEvictId !== neighbor.id) {
          AudioManager.getInstance().playTap();
          confirmEvictId = neighbor.id;
          render();
          return;
        }
        confirmEvictId = null;
        if (gm.evictNeighbor(neighbor.id)) {
          AudioManager.getInstance().playTap();
          AudioManager.getInstance().haptic(12);
        }
      });
      actionRow.appendChild(evictBtn);

      if (isConfirm) {
        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "hhr-mini-btn";
        cancelBtn.textContent = t("res.cancel");
        cancelBtn.addEventListener("click", () => {
          AudioManager.getInstance().playTap();
          confirmEvictId = null;
          render();
        });
        actionRow.appendChild(cancelBtn);
      }

      card.appendChild(actionRow);

      // Compact 5-Hat (+ None) wardrobe picker
      const wardLabel = document.createElement("div");
      wardLabel.className = "hhr-section-label";
      wardLabel.textContent = t("res.wardrobe");
      card.appendChild(wardLabel);

      const hatGrid = document.createElement("div");
      hatGrid.className = "hhr-hat-grid";
      for (const hatItem of HAT_CATALOG) {
        const unlocked = hatItem.id === "none" || state.unlockedHats.includes(hatItem.id);
        const equipped = neighbor.hatId === hatItem.id;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `hhr-hat-btn${equipped ? " is-selected" : ""}`;
        btn.dataset.hatId = hatItem.id;

        if (hatItem.id !== "none") {
          const hImg = document.createElement("img");
          hImg.src = AssetLoader.resolveAssetUrl(`assets/sprites/hats/${hatItem.id}.png`);
          hImg.alt = t(hatItem.nameKey);
          btn.appendChild(hImg);
        } else {
          const slash = document.createElement("span");
          slash.className = "hhr-hat-none";
          slash.textContent = "—";
          btn.appendChild(slash);
        }

        const label = document.createElement("small");
        if (unlocked) {
          label.textContent = t(hatItem.nameKey);
        } else if (hatItem.unlockMilestone) {
          btn.title = `${t(hatItem.nameKey)} — ${t(hatItem.unlockMilestone.labelKey)}`;
          label.className = "is-milestone";
          label.appendChild(createInlineCurrency("coin", hatItem.unlockCostCoins));
        } else {
          label.appendChild(createInlineCurrency("coin", hatItem.unlockCostCoins));
        }
        btn.appendChild(label);

        btn.addEventListener("click", () => {
          if (!unlocked) {
            if (!gm.unlockHat(hatItem.id)) {
              AudioManager.getInstance().playError();
              showInlineStatus(t("res.not_enough_coins", { cost: hatItem.unlockCostCoins }));
              return;
            }
          }
          if (gm.equipHat(neighbor.id, hatItem.id)) {
            AudioManager.getInstance().playCoin();
            AudioManager.getInstance().haptic(8);
          }
        });

        hatGrid.appendChild(btn);
      }

      card.appendChild(hatGrid);
      wrap.appendChild(card);
    }

    return wrap;
  };

  const renderDecorateTab = (floor: FloorData): HTMLElement => {
    const wrap = document.createElement("div");
    wrap.className = "hhr-res-section";
    const state = gm.getState();

    for (const group of DECOR_SLOTS) {
      const lbl = document.createElement("div");
      lbl.className = "hhr-section-label";
      lbl.textContent = t(group.labelKey);
      wrap.appendChild(lbl);

      const grid = document.createElement("div");
      grid.className = "hhr-decor-grid";
      const items = DECOR_CATALOG.filter((d) => d.slot === group.slot);
      const currentDecorId = floor.decor[group.slot];

      for (const item of items) {
        const unlocked = state.unlockedDecor.includes(item.id);
        const equipped = currentDecorId === item.id;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `hhr-decor-card${equipped ? " is-selected" : ""}`;
        btn.dataset.decorId = item.id;

        const thumbWrap = document.createElement("div");
        thumbWrap.className = "hhr-decor-thumb";
        const img = document.createElement("img");
        img.src = AssetLoader.resolveAssetUrl(`assets/sprites/decor/${item.id}.png`);
        img.alt = t(item.nameKey);
        thumbWrap.appendChild(img);

        const name = document.createElement("strong");
        name.textContent = t(item.nameKey);

        const badge = document.createElement("small");
        badge.className = equipped ? "hhr-bal-ok" : "";
        if (equipped) {
          badge.textContent = t("res.equipped");
        } else if (unlocked) {
          badge.textContent = t("res.equip");
        } else {
          badge.appendChild(createInlineCurrency("coin", item.unlockCostCoins));
        }

        btn.append(thumbWrap, name, badge);
        btn.addEventListener("click", () => {
          if (equipped) {
            gm.setFloorDecor(floorIndex, group.slot, null);
            AudioManager.getInstance().playTap();
            return;
          }
          if (!unlocked) {
            if (!gm.unlockDecor(item.id)) {
              AudioManager.getInstance().playError();
              showInlineStatus(t("res.not_enough_coins", { cost: item.unlockCostCoins }));
              return;
            }
          }
          if (gm.setFloorDecor(floorIndex, group.slot, item.id)) {
            AudioManager.getInstance().playCoin();
            AudioManager.getInstance().haptic(8);
          }
        });

        grid.appendChild(btn);
      }

      wrap.appendChild(grid);
    }

    // Step 16: 4th Apartment Companion slot (tiny 8x8px two-frame critters!)
    const compLbl = document.createElement("div");
    compLbl.className = "hhr-section-label";
    compLbl.textContent = t("res.companion_slot");
    wrap.appendChild(compLbl);

    const compGrid = document.createElement("div");
    compGrid.className = "hhr-companion-grid";
    for (const spec of COMPANION_CATALOG) {
      const unlocked = state.unlockedCompanions.includes(spec.id);
      const equipped = floor.companionId === spec.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `hhr-decor-card${equipped ? " is-selected" : ""}`;
      btn.dataset.companionId = spec.id;

      const thumb = document.createElement("div");
      thumb.className = "hhr-comp-thumb";
      const im = document.createElement("img");
      im.src = AssetLoader.resolveAssetUrl(spec.spritePath);
      im.alt = t(spec.nameKey);
      im.draggable = false;
      thumb.appendChild(im);

      const nm = document.createElement("strong");
      nm.textContent = t(spec.nameKey);

      const badge = document.createElement("small");
      badge.className = equipped ? "hhr-bal-ok" : "";
      if (equipped) {
        badge.textContent = t("res.equipped");
      } else if (unlocked) {
        badge.textContent = t("res.equip");
      } else {
        badge.appendChild(createInlineCurrency("coin", spec.unlockCostCoins));
      }

      btn.append(thumb, nm, badge);
      btn.addEventListener("click", () => {
        if (equipped) {
          gm.equipFloorCompanion(floorIndex, null);
          AudioManager.getInstance().playTap();
          return;
        }
        if (!unlocked) {
          if (!gm.unlockCompanion(spec.id)) {
            AudioManager.getInstance().playError();
            showInlineStatus(t("res.not_enough_coins", { cost: spec.unlockCostCoins }));
            return;
          }
        }
        if (gm.equipFloorCompanion(floorIndex, spec.id)) {
          AudioManager.getInstance().playCoin();
          AudioManager.getInstance().haptic(8);
        }
      });
      compGrid.appendChild(btn);
    }
    wrap.appendChild(compGrid);

    return wrap;
  };

  const render = () => {
    const floor = gm.getFloor(floorIndex);
    if (!floor || floor.type !== "residential") {
      modalManager.pop();
      return;
    }

    root.innerHTML = "";
    root.appendChild(renderHeader(floor));
    root.appendChild(renderTabs());

    const synergies = getFloorSynergies(gm.getState().floors, floor.floorIndex);
    if (synergies.length > 0) {
      const strip = document.createElement("div");
      strip.className = "hhr-synergy-strip";
      for (const s of synergies) {
        const pill = document.createElement("span");
        pill.className = "hhr-synergy-pill";
        pill.textContent = t(s.rule.labelKey);
        strip.appendChild(pill);
      }
      root.appendChild(strip);
    }

    if (statusMessage) {
      const alert = document.createElement("div");
      alert.className = "hhr-res-status";
      alert.textContent = statusMessage;
      root.appendChild(alert);
    }

    root.appendChild(
      activeTab === "neighbors" ? renderNeighborsTab(floor) : renderDecorateTab(floor),
    );
  };

  // Subscribe cleanly to live state & language changes — ALWAYS unsubscribed in onClose()
  const offState = gm.on("stateChanged", () => {
    if (!renaming) render();
  });
  const offLang = I18n.onLanguageChanged(() => render());

  render();

  modalManager.push({
    id: `res_inspect_${floorIndex}`,
    element: root,
    dismissOnBackdrop: true,
    onClose: () => {
      offState();
      offLang();
      if (statusTimer !== null) {
        window.clearTimeout(statusTimer);
        statusTimer = null;
      }
    },
  });
}
