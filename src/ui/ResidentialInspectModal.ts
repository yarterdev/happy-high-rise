import { DECOR_CATALOG, HAT_CATALOG } from "../config/CosmeticCatalog";
import { AssetLoader } from "../engine/AssetLoader";
import { getHeadTopOffset } from "../entities/NPCEntity";
import type { CommercialCategory, DecorSlot, FloorData, NeighborData } from "../models/GameTypes";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { I18n, t } from "../systems/I18n";
import { getFloorSynergies } from "../systems/SynergySystem";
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

      nameLine.append(nameEl, relBadge);

      const jobLine = document.createElement("div");
      jobLine.className = "hhr-nbr-sub";
      jobLine.textContent = `${t("neighbor.dream_job")}: ${gm.getDreamJobName(neighbor)}`;
      if (neighbor.dreamJobActive) {
        const dBadge = document.createElement("span");
        dBadge.className = "hhr-dream-pip";
        dBadge.textContent = t("res.active_badge");
        jobLine.appendChild(dBadge);
      }

      const skillsLine = document.createElement("div");
      skillsLine.className = "hhr-skill-chips";
      for (const sk of SKILL_KEYS) {
        const chip = document.createElement("span");
        chip.className = "hhr-skill-chip";
        chip.textContent = `${sk.label}:${neighbor.skills[sk.key]}`;
        skillsLine.appendChild(chip);
      }

      meta.append(nameLine, jobLine, skillsLine);
      topRow.appendChild(meta);
      card.appendChild(topRow);

      // Dedicated wrapped Move Out row so "Say goodbye to {name}?" never overlaps skills/name
      const actionRow = document.createElement("div");
      actionRow.className = "hhr-nbr-actions";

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
        label.textContent = unlocked
          ? t(hatItem.nameKey)
          : `${hatItem.unlockCostCoins}c`;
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
        badge.textContent = equipped
          ? t("res.equipped")
          : unlocked
            ? t("res.equip")
            : `${item.unlockCostCoins}c`;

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
