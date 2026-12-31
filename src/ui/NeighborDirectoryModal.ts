import { getAccessoryOffsetY } from "../data/visualCatalog";
import { AssetLoader } from "../engine/AssetLoader";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { I18n, t } from "../systems/I18n";
import type { ModalManager } from "./ModalManager";
import { openNeighborProfileModal } from "./NeighborProfileModal";

export interface OpenNeighborDirectoryOptions {
  modalManager: ModalManager;
  onPanToFloor?: (floorIndex: number) => void;
  onOpenApartment?: (floorIndex: number) => void;
  onOpenWorkplace?: (floorIndex: number) => void;
}

type DirectoryFilter = "all" | "on_break" | "dream_job";

/**
 * Step 15B: Top-left HUD Neighbor Directory Modal.
 * Lists every resident with sprite thumbnail, job / "On Break", Dream Job badge,
 * Happiness, apartment floor, and filter chips (All / On Break / Dream Job).
 */
export function openNeighborDirectoryModal(options: OpenNeighborDirectoryOptions): void {
  const { modalManager, onPanToFloor, onOpenApartment, onOpenWorkplace } = options;
  const gm = GameManager.getInstance();
  const audio = AudioManager.getInstance();

  let activeFilter: DirectoryFilter = "all";
  const root = document.createElement("div");
  root.className = "hhr-modal hhr-directory-modal";

  const render = () => {
    const all = gm.getState().neighbors;
    const filtered = all.filter((n) => {
      if (activeFilter === "on_break") return n.workFloorIndex === null;
      if (activeFilter === "dream_job") return n.dreamJobActive;
      return true;
    });

    root.innerHTML = "";

    const header = document.createElement("div");
    header.className = "hhr-modal-header";
    const title = document.createElement("h2");
    title.className = "hhr-modal-title";
    title.textContent = `${t("dir.title")} (${all.length})`;

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "hhr-btn-close";
    closeBtn.textContent = "X";
    closeBtn.setAttribute("aria-label", t("menu.close"));
    closeBtn.addEventListener("click", () => {
      audio.playTap();
      modalManager.pop();
    });
    header.append(title, closeBtn);
    root.appendChild(header);

    // Filter chips: All / On Break / Dream Job
    const chips = document.createElement("div");
    chips.className = "hhr-dir-filters";
    const defs: Array<{ id: DirectoryFilter; label: string }> = [
      { id: "all", label: t("dir.filter_all") },
      { id: "on_break", label: t("neighbor.unemployed") },
      { id: "dream_job", label: t("dir.filter_dream") },
    ];
    for (const def of defs) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `hhr-tab-btn${activeFilter === def.id ? " is-active" : ""}`;
      btn.dataset.dirFilter = def.id;
      btn.textContent = def.label;
      btn.addEventListener("click", () => {
        audio.playTap();
        activeFilter = def.id;
        render();
      });
      chips.appendChild(btn);
    }
    root.appendChild(chips);

    const list = document.createElement("div");
    list.className = "hhr-dir-list";

    if (filtered.length === 0) {
      const empty = document.createElement("p");
      empty.className = "hhr-help-sub";
      empty.textContent = t("dir.empty");
      list.appendChild(empty);
    } else {
      for (const n of filtered) {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "hhr-dir-row";
        row.dataset.dirNeighbor = n.id;

        const av = document.createElement("div");
        av.className = "hhr-dir-thumb";
        const spriteBox = document.createElement("div");
        spriteBox.className = "hhr-avatar-sprite-box";
        const sp = document.createElement("img");
        sp.className = "hhr-avatar-body";
        sp.src = AssetLoader.resolveAssetUrl(`assets/sprites/animals/${n.species}.png`);
        sp.alt = n.name;
        sp.draggable = false;
        spriteBox.appendChild(sp);
        if (n.hatId && n.hatId !== "none") {
          const hat = document.createElement("img");
          hat.src = AssetLoader.resolveAssetUrl(`assets/sprites/hats/${n.hatId}.png`);
          hat.alt = "";
          hat.className = "hhr-avatar-acc";
          hat.style.top = `${(getAccessoryOffsetY(n.species, n.hatId) / 22) * 100}%`;
          hat.draggable = false;
          spriteBox.appendChild(hat);
        }
        av.appendChild(spriteBox);

        const copy = document.createElement("div");
        copy.className = "hhr-dir-copy";
        const nameLine = document.createElement("div");
        nameLine.className = "hhr-dir-name-line";
        const nm = document.createElement("strong");
        nm.textContent = n.name;
        nameLine.appendChild(nm);
        if (n.dreamJobActive) {
          const badge = document.createElement("span");
          badge.className = "hhr-dream-pill";
          badge.textContent = t("dir.dream_badge");
          nameLine.appendChild(badge);
        }

        const workFloor = n.workFloorIndex !== null ? gm.getFloor(n.workFloorIndex) : null;
        const jobLine = document.createElement("small");
        jobLine.textContent = `${workFloor ? workFloor.name : t("neighbor.unemployed")} • F${n.homeFloorIndex} • ${t("social.happiness_lv", { lv: n.happinessLevel })}`;

        copy.append(nameLine, jobLine);

        const go = document.createElement("span");
        go.className = "hhr-dir-chevron";
        go.textContent = ">";

        row.append(av, copy, go);
        row.addEventListener("click", () => {
          audio.playTap();
          onPanToFloor?.(workFloor ? workFloor.floorIndex : n.homeFloorIndex);
          openNeighborProfileModal({
            modalManager,
            neighborId: n.id,
            onPanToFloor,
            onOpenApartment,
            onOpenWorkplace,
          });
        });
        list.appendChild(row);
      }
    }

    root.appendChild(list);
  };

  const offState = gm.on("stateChanged", render);
  const offLang = I18n.onLanguageChanged(render);
  render();

  modalManager.push({
    id: "neighbor_directory_modal",
    element: root,
    dismissOnBackdrop: true,
    onClose: () => {
      offState();
      offLang();
    },
  });
}
