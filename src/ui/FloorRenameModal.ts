import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { t } from "../systems/I18n";
import type { ModalManager } from "./ModalManager";

export interface OpenFloorRenameOptions {
  modalManager: ModalManager;
  floorIndex: number;
  onRenamed?: (newName: string) => void;
}

/**
 * Lightweight inline rename modal for Commercial / under-construction floors.
 * In Step 7, built Commercial floors will open the full CommercialInspectModal
 * (which also includes inline rename).
 */
export function openFloorRenameModal(options: OpenFloorRenameOptions): void {
  const { modalManager, floorIndex, onRenamed } = options;
  const gm = GameManager.getInstance();
  const floor = gm.getFloor(floorIndex);
  if (!floor || floor.type === "cargo_bay" || floor.type === "lobby") return;

  const root = document.createElement("div");
  root.className = "hhr-modal hhr-rename-modal";

  const header = document.createElement("div");
  header.className = "hhr-modal-header";

  const title = document.createElement("h2");
  title.className = "hhr-modal-title";
  title.textContent = `F${floor.floorIndex} ${t("neighbor.rename")}`;

  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "hhr-btn-close";
  closeBtn.textContent = "X";
  closeBtn.setAttribute("aria-label", t("menu.close"));

  header.append(title, closeBtn);

  const form = document.createElement("form");
  form.className = "hhr-vip-actions";

  const input = document.createElement("input");
  input.type = "text";
  input.className = "hhr-rename-input";
  input.maxLength = 18;
  input.value = floor.name;
  input.placeholder = t("res.rename_placeholder");
  input.setAttribute("aria-label", t("neighbor.rename"));

  const saveBtn = document.createElement("button");
  saveBtn.type = "submit";
  saveBtn.className = "hhr-btn-primary";
  saveBtn.textContent = t("res.save");

  form.append(input, saveBtn);
  root.append(header, form);

  const onCloseClick = () => {
    AudioManager.getInstance().playTap();
    modalManager.pop();
  };

  const onSubmit = (e: Event) => {
    e.preventDefault();
    if (gm.renameFloor(floorIndex, input.value)) {
      const updated = gm.getFloor(floorIndex)?.name ?? input.value.trim().toUpperCase();
      AudioManager.getInstance().playTap();
      AudioManager.getInstance().haptic(8);
      onRenamed?.(updated);
    }
    modalManager.pop();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      modalManager.pop();
    }
  };

  closeBtn.addEventListener("click", onCloseClick);
  form.addEventListener("submit", onSubmit);
  input.addEventListener("keydown", onKeyDown);

  modalManager.push({
    id: `floor_rename_${floorIndex}`,
    element: root,
    dismissOnBackdrop: true,
    onOpen: () => {
      window.setTimeout(() => {
        input.focus();
        input.select();
      }, 0);
    },
    onClose: () => {
      closeBtn.removeEventListener("click", onCloseClick);
      form.removeEventListener("submit", onSubmit);
      input.removeEventListener("keydown", onKeyDown);
    },
  });
}
