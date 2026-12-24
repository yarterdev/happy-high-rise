import { HELP_CATALOG } from "../data/helpCatalog";
import { AssetLoader } from "../engine/AssetLoader";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { I18n, t } from "../systems/I18n";
import type { ModalManager } from "./ModalManager";

export interface OpenHelpModalOptions {
  modalManager: ModalManager;
  onReplayTutorial?: () => void;
}

/**
 * Step 14.5 Data-Driven Help & FAQ Handbook Modal.
 * Styled in Happy High-Rise's cozy oak/walnut wood + cream parchment theme
 * with collapsible accordions and an exitable Replay Tutorial button at the top.
 */
export function openHelpModal(options: OpenHelpModalOptions): void {
  const { modalManager, onReplayTutorial } = options;
  const gm = GameManager.getInstance();
  const audio = AudioManager.getInstance();

  // Opening Help satisfies Step 6 of the mandatory onboarding tutorial
  gm.notifyHelpOpened();

  const expandedIds = new Set<string>(["elevator"]);
  const root = document.createElement("div");
  root.className = "hhr-modal hhr-help-modal";

  const render = () => {
    root.innerHTML = "";

    const header = document.createElement("div");
    header.className = "hhr-modal-header";

    const titleWrap = document.createElement("div");
    titleWrap.className = "hhr-help-title-wrap";
    const badge = document.createElement("span");
    badge.className = "hhr-help-q-badge";
    badge.textContent = "?";
    const title = document.createElement("h2");
    title.className = "hhr-modal-title";
    title.textContent = t("help.title");
    titleWrap.append(badge, title);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "hhr-btn-close";
    closeBtn.textContent = "X";
    closeBtn.setAttribute("aria-label", t("menu.close"));
    closeBtn.addEventListener("click", () => {
      audio.playTap();
      modalManager.pop();
    });

    header.append(titleWrap, closeBtn);
    root.appendChild(header);

    // Top Replay Tutorial CTA (always launches exitable replay mode)
    const replayBtn = document.createElement("button");
    replayBtn.type = "button";
    replayBtn.className = "hhr-mini-btn is-green hhr-help-replay-btn";
    replayBtn.dataset.action = "replay-tutorial";
    replayBtn.textContent = t("help.replay_tutorial");
    replayBtn.addEventListener("click", () => {
      audio.playTap();
      gm.startTutorialReplay();
      // Close Help and any underlying Menu screen so the live tower spotlight shows immediately
      modalManager.closeAll();
      onReplayTutorial?.();
    });
    root.appendChild(replayBtn);

    const sub = document.createElement("p");
    sub.className = "hhr-help-sub";
    sub.textContent = t("help.subtitle");
    root.appendChild(sub);

    const list = document.createElement("div");
    list.className = "hhr-help-list";

    for (const sec of HELP_CATALOG) {
      const isOpen = expandedIds.has(sec.id);
      const card = document.createElement("section");
      card.className = `hhr-help-acc${isOpen ? " is-open" : ""}`;
      card.dataset.helpSection = sec.id;

      const trigger = document.createElement("button");
      trigger.type = "button";
      trigger.className = "hhr-help-acc-head";
      trigger.setAttribute("aria-expanded", String(isOpen));
      trigger.dataset.helpToggle = sec.id;

      const icon = document.createElement("img");
      icon.src = AssetLoader.resolveAssetUrl(sec.iconPath);
      icon.alt = "";
      icon.draggable = false;

      const label = document.createElement("span");
      label.className = "hhr-help-acc-title";
      label.textContent = t(sec.titleKey as Parameters<typeof t>[0]);

      const caret = document.createElement("span");
      caret.className = "hhr-help-acc-caret";
      caret.textContent = isOpen ? "−" : "+";

      trigger.append(icon, label, caret);
      trigger.addEventListener("click", () => {
        audio.playTap();
        if (expandedIds.has(sec.id)) {
          expandedIds.delete(sec.id);
        } else {
          expandedIds.add(sec.id);
        }
        render();
      });

      card.appendChild(trigger);

      if (isOpen) {
        const panel = document.createElement("div");
        panel.className = "hhr-help-acc-body";
        const ul = document.createElement("ul");
        for (const itemKey of sec.itemKeys) {
          const li = document.createElement("li");
          li.textContent = t(itemKey as Parameters<typeof t>[0]);
          ul.appendChild(li);
        }
        panel.appendChild(ul);
        card.appendChild(panel);
      }

      list.appendChild(card);
    }

    root.appendChild(list);
  };

  const offLang = I18n.onLanguageChanged(() => render());
  render();

  modalManager.push({
    id: "help_faq_modal",
    element: root,
    dismissOnBackdrop: true,
    onClose: () => {
      offLang();
    },
  });
}
