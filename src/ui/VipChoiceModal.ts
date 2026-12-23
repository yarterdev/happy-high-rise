import { AssetLoader } from "../engine/AssetLoader";
import type { VipType } from "../models/GameTypes";
import { AudioManager } from "../systems/AudioManager";
import { t } from "../systems/I18n";
import type { ModalManager } from "./ModalManager";

export interface OpenVipChoiceOptions {
  modalManager: ModalManager;
  vipType: VipType;
  vipCountInLobby: number;
  maxVipLobby: number;
  onUseNow: () => void;
  onKeepInLobby: () => void;
}

const VIP_LABEL_KEY = {
  big_spender: "vip.big_spender",
  level_mover: "vip.level_mover",
  celebrity: "vip.celebrity",
} as const;

/**
 * Compact two-button choice modal strictly for VIP arrivals:
 * - "Use Now" boards the VIP onto the elevator cab immediately
 * - "Keep in Lobby" stores the VIP in the 5-slot Arrivals VIP queue
 */
export function openVipChoiceModal(options: OpenVipChoiceOptions): void {
  const { modalManager, vipType, vipCountInLobby, maxVipLobby, onUseNow, onKeepInLobby } = options;
  const lobbyFull = vipCountInLobby >= maxVipLobby;

  const root = document.createElement("div");
  root.className = "hhr-modal hhr-vip-modal";

  // Header
  const header = document.createElement("div");
  header.className = "hhr-modal-header";
  const title = document.createElement("h2");
  title.className = "hhr-modal-title";
  title.textContent = t("vip.arrived_title");
  header.appendChild(title);
  root.appendChild(header);

  // Body with pixel-art VIP sprite
  const body = document.createElement("div");
  body.className = "hhr-vip-body";

  const spriteWrap = document.createElement("div");
  spriteWrap.className = "hhr-vip-sprite-wrap";
  const img = document.createElement("img");
  img.className = "hhr-vip-sprite";
  img.src = AssetLoader.resolveAssetUrl(`assets/sprites/animals/vip_${vipType}.png`);
  img.alt = t(VIP_LABEL_KEY[vipType]);
  spriteWrap.appendChild(img);

  const info = document.createElement("div");
  info.className = "hhr-vip-info";
  const nameEl = document.createElement("strong");
  nameEl.textContent = t(VIP_LABEL_KEY[vipType]);
  const descEl = document.createElement("p");
  descEl.textContent = t("vip.arrived_desc", {
    name: t(VIP_LABEL_KEY[vipType]),
    count: vipCountInLobby,
    max: maxVipLobby,
  });
  info.append(nameEl, descEl);

  body.append(spriteWrap, info);
  root.appendChild(body);

  // Two-button actions (strictly Use Now vs Keep in Lobby)
  const actions = document.createElement("div");
  actions.className = "hhr-vip-actions";

  const useBtn = document.createElement("button");
  useBtn.type = "button";
  useBtn.className = "hhr-btn-primary";
  useBtn.textContent = t("vip.use_now");

  const keepBtn = document.createElement("button");
  keepBtn.type = "button";
  keepBtn.className = "hhr-btn-secondary";
  keepBtn.disabled = lobbyFull;
  keepBtn.textContent = lobbyFull ? t("vip.lobby_full") : t("vip.keep_lobby");

  const onUseClick = () => {
    AudioManager.getInstance().playTap();
    AudioManager.getInstance().haptic(10);
    modalManager.pop();
    onUseNow();
  };

  const onKeepClick = () => {
    if (lobbyFull) return;
    AudioManager.getInstance().playTap();
    AudioManager.getInstance().haptic(8);
    modalManager.pop();
    onKeepInLobby();
  };

  useBtn.addEventListener("click", onUseClick);
  keepBtn.addEventListener("click", onKeepClick);
  actions.append(useBtn, keepBtn);
  root.appendChild(actions);

  modalManager.push({
    id: `vip_choice_${Date.now()}`,
    element: root,
    dismissOnBackdrop: false,
    onClose: () => {
      useBtn.removeEventListener("click", onUseClick);
      keepBtn.removeEventListener("click", onKeepClick);
    },
  });
}

export interface OpenVipDropConfirmOptions {
  modalManager: ModalManager;
  vipType: VipType;
  floorIndex: number;
  floorName: string;
  vipCountInLobby: number;
  maxVipLobby: number;
  onUseHere: () => void;
  onKeepRiding: () => void;
  onReturnToLobby: () => void;
}

/**
 * Confirmation modal shown when a VIP arrives at any destination floor (>= 1).
 * Prevents accidental VIP waste and lets players keep riding or return the VIP to Lobby.
 */
export function openVipDropConfirmModal(options: OpenVipDropConfirmOptions): void {
  const {
    modalManager,
    vipType,
    floorIndex,
    floorName,
    vipCountInLobby,
    maxVipLobby,
    onUseHere,
    onKeepRiding,
    onReturnToLobby,
  } = options;
  const lobbyFull = vipCountInLobby >= maxVipLobby;

  const root = document.createElement("div");
  root.className = "hhr-modal hhr-vip-modal hhr-vip-confirm-modal";

  const header = document.createElement("div");
  header.className = "hhr-modal-header";
  const title = document.createElement("h2");
  title.className = "hhr-modal-title";
  title.textContent = t("vip.confirm_title");
  header.appendChild(title);
  root.appendChild(header);

  const body = document.createElement("div");
  body.className = "hhr-vip-body";

  const spriteWrap = document.createElement("div");
  spriteWrap.className = "hhr-vip-sprite-wrap";
  const img = document.createElement("img");
  img.className = "hhr-vip-sprite";
  img.src = AssetLoader.resolveAssetUrl(`assets/sprites/animals/vip_${vipType}.png`);
  img.alt = t(VIP_LABEL_KEY[vipType]);
  spriteWrap.appendChild(img);

  const info = document.createElement("div");
  info.className = "hhr-vip-info";
  const nameEl = document.createElement("strong");
  nameEl.textContent = t(VIP_LABEL_KEY[vipType]);
  const descEl = document.createElement("p");
  descEl.textContent = t("vip.confirm_desc", {
    name: t(VIP_LABEL_KEY[vipType]),
    floor: floorIndex,
    floorName,
  });
  info.append(nameEl, descEl);

  body.append(spriteWrap, info);
  root.appendChild(body);

  const actions = document.createElement("div");
  actions.className = "hhr-vip-actions";

  const useBtn = document.createElement("button");
  useBtn.type = "button";
  useBtn.className = "hhr-btn-primary";
  useBtn.textContent = t("vip.use_here");

  const keepRidingBtn = document.createElement("button");
  keepRidingBtn.type = "button";
  keepRidingBtn.className = "hhr-btn-secondary";
  keepRidingBtn.textContent = t("vip.keep_riding");

  const returnBtn = document.createElement("button");
  returnBtn.type = "button";
  returnBtn.className = "hhr-btn-amber";
  returnBtn.disabled = lobbyFull;
  returnBtn.textContent = lobbyFull ? t("vip.lobby_full") : t("vip.return_lobby");

  const onUseClick = () => {
    AudioManager.getInstance().playTap();
    AudioManager.getInstance().haptic(10);
    modalManager.pop();
    onUseHere();
  };

  const onKeepClick = () => {
    AudioManager.getInstance().playTap();
    AudioManager.getInstance().haptic(8);
    modalManager.pop();
    onKeepRiding();
  };

  const onReturnClick = () => {
    if (lobbyFull) return;
    AudioManager.getInstance().playTap();
    AudioManager.getInstance().haptic(8);
    modalManager.pop();
    onReturnToLobby();
  };

  useBtn.addEventListener("click", onUseClick);
  keepRidingBtn.addEventListener("click", onKeepClick);
  returnBtn.addEventListener("click", onReturnClick);
  actions.append(useBtn, keepRidingBtn, returnBtn);
  root.appendChild(actions);

  modalManager.push({
    id: `vip_confirm_${Date.now()}`,
    element: root,
    dismissOnBackdrop: false,
    onClose: () => {
      useBtn.removeEventListener("click", onUseClick);
      keepRidingBtn.removeEventListener("click", onKeepClick);
      returnBtn.removeEventListener("click", onReturnClick);
    },
  });
}
