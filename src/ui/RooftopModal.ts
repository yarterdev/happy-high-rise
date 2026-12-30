import { AssetLoader } from "../engine/AssetLoader";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { I18n, t } from "../systems/I18n";
import { ROOFTOP_PROP_CATALOG } from "../systems/SubLevelSystem";
import { createInlineCurrency } from "./CurrencyUI";
import type { ModalManager } from "./ModalManager";

export interface OpenRooftopModalOptions {
  modalManager: ModalManager;
  strollerNames?: string[];
  onToast?: (msg: string) => void;
}

/**
 * Step 14 Living Rooftop Terrace Prop Unlock Modal.
 * Styled strictly in Happy High-Rise's cozy oak/walnut wood + cream parchment theme.
 */
export function openRooftopModal(options: OpenRooftopModalOptions): void {
  const { modalManager, strollerNames = [], onToast } = options;
  const gm = GameManager.getInstance();
  const audio = AudioManager.getInstance();

  let statusMsg: string | null = null;
  let statusTimer: number | null = null;

  const root = document.createElement("div");
  root.className = "hhr-modal hhr-rooftop-modal";

  const showStatus = (msg: string) => {
    statusMsg = msg;
    if (statusTimer !== null) window.clearTimeout(statusTimer);
    render();
    statusTimer = window.setTimeout(() => {
      statusMsg = null;
      statusTimer = null;
      render();
    }, 2200);
    onToast?.(msg);
  };

  const render = () => {
    const unlocked = gm.getState().rooftop?.unlockedProps ?? [];
    root.innerHTML = "";

    const header = document.createElement("div");
    header.className = "hhr-modal-header";

    const title = document.createElement("h2");
    title.className = "hhr-modal-title";
    title.textContent = t("rooftop.title");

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

    const sub = document.createElement("p");
    sub.className = "hhr-rooftop-sub";
    sub.textContent =
      strollerNames.length > 0
        ? t("rooftop.strolling", { names: strollerNames.join(", ") })
        : t("rooftop.subtitle");
    root.appendChild(sub);

    if (statusMsg) {
      const alert = document.createElement("div");
      alert.className = "hhr-res-status";
      alert.textContent = statusMsg;
      root.appendChild(alert);
    }

    const list = document.createElement("div");
    list.className = "hhr-rooftop-list";

    for (const spec of ROOFTOP_PROP_CATALOG) {
      const isOwned = unlocked.includes(spec.id);
      const card = document.createElement("div");
      card.className = `hhr-rooftop-card${isOwned ? " is-owned" : ""}`;
      card.dataset.rooftopProp = spec.id;

      const thumb = document.createElement("div");
      thumb.className = "hhr-rooftop-thumb";
      const img = document.createElement("img");
      img.src = AssetLoader.resolveAssetUrl(spec.spritePath);
      img.alt = t(spec.nameKey as Parameters<typeof t>[0]);
      thumb.appendChild(img);

      const copy = document.createElement("div");
      copy.className = "hhr-nbr-meta";
      const nm = document.createElement("strong");
      nm.textContent = t(spec.nameKey as Parameters<typeof t>[0]);
      const desc = document.createElement("small");
      desc.className = "hhr-nbr-sub";
      desc.textContent = t(spec.descKey as Parameters<typeof t>[0]);
      copy.append(nm, desc);

      const btn = document.createElement("button");
      btn.type = "button";
      if (isOwned) {
        btn.className = "hhr-mini-btn is-green";
        btn.textContent = t("rooftop.owned");
        btn.disabled = true;
      } else {
        btn.className = "hhr-mini-btn is-amber";
        btn.dataset.unlockProp = spec.id;
        btn.appendChild(createInlineCurrency("crystal", spec.costCrystals));
        btn.addEventListener("click", () => {
          if (gm.unlockRooftopProp(spec.id)) {
            audio.playPerfect();
            AudioManager.getInstance().haptic(16);
            showStatus(
              t("rooftop.unlocked_toast", {
                name: t(spec.nameKey as Parameters<typeof t>[0]),
              }),
            );
          } else {
            audio.playError();
            showStatus(t("com.need_crystals", { cost: spec.costCrystals }));
          }
        });
      }

      card.append(thumb, copy, btn);
      list.appendChild(card);
    }

    root.appendChild(list);
  };

  const offState = gm.on("stateChanged", () => render());
  const offLang = I18n.onLanguageChanged(() => render());

  render();

  modalManager.push({
    id: "rooftop_terrace_modal",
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
