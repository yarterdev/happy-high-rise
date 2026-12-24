import { AssetLoader } from "../engine/AssetLoader";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { I18n, t, type LocaleKey } from "../systems/I18n";
import type { ModalManager } from "./ModalManager";

export interface NewsFlashModalOptions {
  modalManager: ModalManager;
  /** Optional headline index (1..16) for deterministic previews/tests. */
  headlineIndex?: number;
  /** Optional custom headline text (e.g., Step 13B Pink Crush couple announcement). */
  customHeadline?: string;
  onClose?: () => void;
}

const HEADLINE_COUNT = 16;

function pickLiveHeadline(index?: number): {
  key: LocaleKey;
  name: string;
  floor: string;
} {
  const gm = GameManager.getInstance();
  const state = gm.getState();

  const idx =
    index !== undefined
      ? Math.max(1, Math.min(HEADLINE_COUNT, Math.floor(index)))
      : 1 + Math.floor(Math.random() * HEADLINE_COUNT);

  const key = `news.headline.${idx}` as LocaleKey;
  const nbr =
    state.neighbors.length > 0
      ? state.neighbors[Math.floor(Math.random() * state.neighbors.length)]
      : null;
  const builtFloors = state.floors.filter((f) => f.floorIndex >= 1);
  const flr =
    builtFloors.length > 0
      ? builtFloors[Math.floor(Math.random() * builtFloors.length)]
      : state.floors[0];

  return {
    key,
    name: nbr?.name ?? "Mayor Cat",
    floor: flr?.name ?? "Arrivals",
  };
}

/**
 * Step 11 skippable Mayor Cat News Flash broadcast modal.
 * Styled strictly in Happy High-Rise's cozy oak/walnut wood + cream parchment theme.
 * Respects `settings.newsFlashEnabled` when triggered automatically.
 */
export function openNewsFlashModal(options: NewsFlashModalOptions): boolean {
  const { modalManager, headlineIndex, customHeadline, onClose } = options;
  const picked = pickLiveHeadline(headlineIndex);
  const audio = AudioManager.getInstance();

  const root = document.createElement("div");
  root.className = "hhr-modal hhr-news-modal";

  const banner = document.createElement("header");
  banner.className = "hhr-news-banner";

  const badgeImg = document.createElement("img");
  badgeImg.src = AssetLoader.resolveAssetUrl("assets/sprites/icons/news_badge.png");
  badgeImg.alt = "News";
  badgeImg.draggable = false;

  const titleEl = document.createElement("h2");
  titleEl.className = "hhr-news-title";

  banner.append(badgeImg, titleEl);

  const body = document.createElement("div");
  body.className = "hhr-news-body";

  const anchorRow = document.createElement("div");
  anchorRow.className = "hhr-news-anchor";

  const portrait = document.createElement("img");
  portrait.className = "hhr-news-portrait";
  portrait.src = AssetLoader.resolveAssetUrl("assets/sprites/icons/mission_portrait.png");
  portrait.alt = "Mayor Cat";
  portrait.draggable = false;

  const bylineWrap = document.createElement("div");
  bylineWrap.className = "hhr-news-byline-wrap";

  const bylineEl = document.createElement("strong");
  bylineEl.className = "hhr-news-byline";

  const headlineEl = document.createElement("p");
  headlineEl.className = "hhr-news-headline";

  bylineWrap.append(bylineEl, headlineEl);
  anchorRow.append(portrait, bylineWrap);

  const skipBtn = document.createElement("button");
  skipBtn.type = "button";
  skipBtn.className = "hhr-btn-primary hhr-news-skip";
  skipBtn.dataset.action = "news-skip";

  const renderCopy = () => {
    titleEl.textContent = t("news.title");
    bylineEl.textContent = t("news.byline");
    headlineEl.textContent =
      customHeadline ??
      t(picked.key, {
        name: picked.name,
        floor: picked.floor,
      });
    skipBtn.textContent = t("news.skip");
  };
  renderCopy();

  const onSkip = () => {
    audio.playTap();
    modalManager.pop();
  };
  skipBtn.addEventListener("click", onSkip);

  const offLang = I18n.onLanguageChanged(renderCopy);

  body.append(anchorRow, skipBtn);
  root.append(banner, body);

  audio.playTap();
  modalManager.push({
    id: `news_flash_${Date.now()}`,
    element: root,
    dismissOnBackdrop: true,
    onClose: () => {
      skipBtn.removeEventListener("click", onSkip);
      offLang();
      onClose?.();
    },
  });
  return true;
}
