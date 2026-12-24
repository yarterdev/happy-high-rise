import { AssetLoader } from "../engine/AssetLoader";
import { AudioManager } from "../systems/AudioManager";
import type { OfflineProgressResult } from "../systems/GameManager";
import { I18n, t } from "../systems/I18n";
import type { ModalManager } from "./ModalManager";

export interface OfflineModalOptions {
  modalManager: ModalManager;
  result: OfflineProgressResult;
  onContinue?: () => void;
}

function formatAwayDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${Math.max(1, mins)}m`;
}

/**
 * Step 10 Offline Earnings Modal ("Where've You Been?!") matching reference 5887.png's
 * centered speech-bubble-above-throne layout, restyled strictly in Happy High-Rise's cozy
 * oak/walnut wood + warm cream parchment + sage-green + honey-gold palette.
 */
export function openOfflineModal(options: OfflineModalOptions): void {
  const { modalManager, result, onContinue } = options;

  const root = document.createElement("div");
  root.className = "hhr-screen-modal hhr-offline-screen";

  // Cozy vaulted study window & floor architecture (CSS pixel art)
  const backdrop = document.createElement("div");
  backdrop.className = "hhr-offline-study";
  backdrop.setAttribute("aria-hidden", "true");
  backdrop.innerHTML = `
    <div class="hhr-offline-window">
      <div class="hhr-offline-star s1"></div>
      <div class="hhr-offline-star s2"></div>
      <div class="hhr-offline-star s3"></div>
      <div class="hhr-offline-star s4"></div>
      <div class="hhr-offline-moon"></div>
      <div class="hhr-offline-mullion-v"></div>
      <div class="hhr-offline-mullion-h"></div>
    </div>
  `;

  const stage = document.createElement("div");
  stage.className = "hhr-offline-stage";

  // Cozy Cream Parchment Speech Bubble above Mayor Cat's oak armchair
  const bubble = document.createElement("section");
  bubble.className = "hhr-offline-bubble";

  const bubbleHead = document.createElement("header");
  bubbleHead.className = "hhr-offline-bubble-head";

  const bubbleBody = document.createElement("div");
  bubbleBody.className = "hhr-offline-bubble-body";

  const leadEl = document.createElement("p");
  leadEl.className = "hhr-offline-lead";

  const rewardRow = document.createElement("div");
  rewardRow.className = "hhr-offline-reward";

  const coinImg = document.createElement("img");
  coinImg.src = AssetLoader.resolveAssetUrl("assets/sprites/icons/coin.png");
  coinImg.alt = "Coins";
  coinImg.draggable = false;

  const amountEl = document.createElement("span");
  amountEl.className = "hhr-offline-amount";

  rewardRow.append(coinImg, amountEl);

  const metaEl = document.createElement("p");
  metaEl.className = "hhr-offline-meta";

  const extraEl = document.createElement("p");
  extraEl.className = "hhr-offline-extra";

  const tail = document.createElement("div");
  tail.className = "hhr-offline-bubble-tail";
  tail.setAttribute("aria-hidden", "true");

  bubbleBody.append(leadEl, rewardRow, metaEl, extraEl);
  bubble.append(bubbleHead, bubbleBody, tail);

  // Mayor Cat seated on a cozy oak & sage armchair atop a wooden dais
  const throneWrap = document.createElement("div");
  throneWrap.className = "hhr-offline-throne-wrap";

  const throne = document.createElement("div");
  throne.className = "hhr-offline-throne";

  const chairBack = document.createElement("div");
  chairBack.className = "hhr-offline-chair-back";
  const chairCushion = document.createElement("div");
  chairCushion.className = "hhr-offline-chair-cushion";
  const armLeft = document.createElement("div");
  armLeft.className = "hhr-offline-chair-arm is-left";
  const armRight = document.createElement("div");
  armRight.className = "hhr-offline-chair-arm is-right";

  const portrait = document.createElement("img");
  portrait.className = "hhr-offline-mayor";
  portrait.src = AssetLoader.resolveAssetUrl("assets/sprites/icons/mission_portrait.png");
  portrait.alt = "Mayor Cat";
  portrait.draggable = false;

  throne.append(chairBack, chairCushion, portrait, armLeft, armRight);

  const daisTop = document.createElement("div");
  daisTop.className = "hhr-offline-dais-top";
  const daisBase = document.createElement("div");
  daisBase.className = "hhr-offline-dais-base";

  throneWrap.append(throne, daisTop, daisBase);

  // Sage-green primary CONTINUE button
  const continueBtn = document.createElement("button");
  continueBtn.type = "button";
  continueBtn.className = "hhr-btn-primary hhr-offline-continue";
  continueBtn.dataset.action = "offline-continue";

  const renderCopy = () => {
    bubbleHead.textContent = t("offline.title");
    leadEl.textContent = t("offline.lead");
    amountEl.textContent = `${result.coinsEarned.toFormattedString()} ${t("offline.coins_unit")}`;

    const awayLabel = formatAwayDuration(result.elapsedSec);
    metaEl.textContent = result.capped
      ? t("offline.away_capped", { time: awayLabel })
      : t("offline.away_time", { time: awayLabel });

    const notes: string[] = [];
    if (result.finishedFloors.length > 0) {
      notes.push(t("offline.floors_done", { count: result.finishedFloors.length }));
    }
    if (result.stockDepleted) {
      notes.push(t("offline.stock_note"));
    }
    if (notes.length > 0) {
      extraEl.textContent = notes.join(" ");
      extraEl.hidden = false;
    } else {
      extraEl.hidden = true;
    }

    continueBtn.textContent = t("offline.continue");
  };

  renderCopy();

  const onContinueClick = () => {
    AudioManager.getInstance().playTap();
    modalManager.pop();
    onContinue?.();
  };
  continueBtn.addEventListener("click", onContinueClick);

  const offLang = I18n.onLanguageChanged(() => renderCopy());

  stage.append(bubble, throneWrap, continueBtn);
  root.append(backdrop, stage);

  modalManager.push({
    id: `offline_modal_${Date.now()}`,
    element: root,
    dismissOnBackdrop: false,
    onClose: () => {
      continueBtn.removeEventListener("click", onContinueClick);
      offLang();
    },
  });
}
