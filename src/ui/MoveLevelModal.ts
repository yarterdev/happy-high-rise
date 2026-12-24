import type { FloorData } from "../models/GameTypes";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { I18n, t } from "../systems/I18n";
import type { ModalManager } from "./ModalManager";

export interface OpenMoveLevelOptions {
  modalManager: ModalManager;
  sourceFloorIndex: number;
  onMoved: (result: { sourceIndex: number; targetIndex: number; floorName: string; targetName?: string }) => void;
  onCancel: () => void;
}

/**
 * Free floor-relocation picker opened when dropping vip_level_mover on a built
 * Residential or Commercial floor (0 Crystals). Swaps positions atomically
 * and updates all Neighbor home/work references.
 */
export function openMoveLevelModal(options: OpenMoveLevelOptions): void {
  const { modalManager, sourceFloorIndex, onMoved, onCancel } = options;
  const gm = GameManager.getInstance();
  const sourceFloor = gm.getFloor(sourceFloorIndex);
  if (!sourceFloor || !gm.canRelocateFloor(sourceFloorIndex)) {
    onCancel();
    return;
  }

  let completed = false;
  const root = document.createElement("div");
  root.className = "hhr-modal hhr-mover-modal";

  const render = () => {
    root.innerHTML = "";
    const curSource = gm.getFloor(sourceFloorIndex);
    if (!curSource) return;

    const header = document.createElement("div");
    header.className = "hhr-modal-header";
    const title = document.createElement("h2");
    title.className = "hhr-modal-title";
    title.textContent = t("vip.mover_title");
    header.appendChild(title);
    root.appendChild(header);

    const desc = document.createElement("p");
    desc.className = "hhr-mover-desc";
    desc.textContent = t("vip.mover_desc", {
      floor: curSource.floorIndex,
      name: curSource.name,
    });
    root.appendChild(desc);

    const list = document.createElement("div");
    list.className = "hhr-menu-list";

    const movable = gm
      .getState()
      .floors.filter((f: FloorData) => f.floorIndex >= 1 && f.floorIndex !== sourceFloorIndex)
      .sort((a, b) => b.floorIndex - a.floorIndex);

    for (const target of movable) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hhr-menu-row-btn";
      btn.dataset.moveTarget = String(target.floorIndex);

      const tag = document.createElement("span");
      tag.className = "hhr-floor-num-tag";
      tag.textContent = `F${target.floorIndex}`;

      const copy = document.createElement("div");
      copy.className = "hhr-menu-card-copy";
      const nm = document.createElement("strong");
      nm.textContent = target.name;
      const meta = document.createElement("small");
      meta.textContent = t("vip.mover_swap_label");
      copy.append(nm, meta);

      const freeTag = document.createElement("span");
      freeTag.className = "hhr-mini-btn is-green";
      freeTag.textContent = t("vip.mover_free");

      btn.append(tag, copy, freeTag);
      btn.addEventListener("click", () => {
        const res = gm.relocateFloor(sourceFloorIndex, target.floorIndex);
        if (!res.ok) return;
        completed = true;
        AudioManager.getInstance().playPerfect();
        AudioManager.getInstance().haptic(18);
        modalManager.pop();
        onMoved({
          sourceIndex: sourceFloorIndex,
          targetIndex: target.floorIndex,
          floorName: res.floorName,
          targetName: res.targetName,
        });
      });
      list.appendChild(btn);
    }

    if (movable.length === 0) {
      const empty = document.createElement("div");
      empty.className = "hhr-empty-card";
      empty.textContent = t("vip.mover_only_one");
      root.appendChild(empty);
    } else {
      root.appendChild(list);
    }

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "hhr-btn-secondary";
    cancelBtn.textContent = t("status.cancel");
    cancelBtn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      modalManager.pop();
    });
    root.appendChild(cancelBtn);
  };

  render();
  const offLang = I18n.onLanguageChanged(render);

  modalManager.push({
    id: `move_level_${sourceFloorIndex}_${Date.now()}`,
    element: root,
    dismissOnBackdrop: false,
    onClose: () => {
      offLang();
      if (!completed) {
        onCancel();
      }
    },
  });
}
