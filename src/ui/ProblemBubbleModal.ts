import { AssetLoader } from "../engine/AssetLoader";
import { getHeadTopOffset } from "../entities/NPCEntity";
import type { NeighborData, PocketItemId } from "../models/GameTypes";
import { AudioManager } from "../systems/AudioManager";
import { GameManager, type ActiveProblemBubble } from "../systems/GameManager";
import { I18n, t } from "../systems/I18n";
import {
  computeCompatibility,
  getPocketItemCatalogEntry,
  getSnackCatalogItem,
} from "../systems/SocialSystem";
import type { ModalManager } from "./ModalManager";
import { openNewsFlashModal } from "./NewsFlashModal";

export interface OpenProblemBubbleModalOptions {
  modalManager: ModalManager;
  bubble: ActiveProblemBubble;
  onToast?: (msg: string) => void;
  onMovedInTogether?: (floorIndex: number) => void;
}

/**
 * Step 13B Pure-Reward Problem Bubble Modal:
 * - Orange ("REQUEST"): Snack/vibe request -> Coins + XP + 35% chance for +1 Crystal.
 * - Blue ("FRIENDLY MEDIATION" — ZERO PENALTY): 2-choice cozy roommate patch-up ->
 *   5-min HARMONY BOOST (+20% sales/stock value at both workplaces) + 1 Crystal + XP + TowerTalk post.
 * - Pink ("TOWER-WIDE CRUSH"): Coach confession (Sweet / Goofy / Bold, odds boosted by Compatibility) ->
 *   forms Couple + News Flash + TowerTalk + one-tap "Move In Together".
 * Styled strictly in Happy High-Rise's oak/walnut wood + cream parchment theme.
 */
export function openProblemBubbleModal(options: OpenProblemBubbleModalOptions): void {
  const { modalManager, bubble, onToast, onMovedInTogether } = options;
  const gm = GameManager.getInstance();
  const audio = AudioManager.getInstance();

  const root = document.createElement("div");
  root.className = `hhr-modal hhr-bubble-modal is-${bubble.problem.kind}`;

  let resultNode: HTMLElement | null = null;
  let movedIn = false;

  const renderPortrait = (neighbor: NeighborData): HTMLElement => {
    const wrap = document.createElement("div");
    wrap.className = "hhr-nbr-portrait hhr-compat-portrait";
    const sp = document.createElement("img");
    sp.className = "hhr-nbr-species";
    sp.src = AssetLoader.resolveAssetUrl(`assets/sprites/animals/${neighbor.species}.png`);
    sp.alt = neighbor.name;
    wrap.appendChild(sp);

    if (neighbor.hatId && neighbor.hatId !== "none") {
      const hat = document.createElement("img");
      hat.className = "hhr-nbr-hat";
      hat.src = AssetLoader.resolveAssetUrl(`assets/sprites/hats/${neighbor.hatId}.png`);
      hat.alt = neighbor.hatId;
      hat.style.setProperty("--hat-head-offset", String(getHeadTopOffset(neighbor.species)));
      wrap.appendChild(hat);
    }
    return wrap;
  };

  const renderPocketGiftLine = (items: PocketItemId[], targetName: string): string => {
    if (items.length === 0) return "";
    const meta = getPocketItemCatalogEntry(items[0]);
    return ` • ${t("social.pocket_gifted", {
      name: targetName,
      item: t(meta.nameKey as Parameters<typeof t>[0]),
    })}`;
  };

  const renderHeader = (kind: "orange" | "blue" | "pink"): HTMLElement => {
    const header = document.createElement("div");
    header.className = "hhr-modal-header";

    const titleWrap = document.createElement("div");
    titleWrap.className = "hhr-bubble-head-left";
    const icon = document.createElement("img");
    icon.className = "hhr-bubble-head-icon";
    icon.src = AssetLoader.resolveAssetUrl(`assets/sprites/social/bubble_${kind}.png`);
    icon.alt = kind;

    const title = document.createElement("h2");
    title.className = "hhr-modal-title";
    title.textContent = t(`bubble.${kind}.title` as Parameters<typeof t>[0]);
    titleWrap.append(icon, title);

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
    return header;
  };

  const showResultCard = (titleText: string, bodyText: string, extraEls: HTMLElement[] = []) => {
    const card = document.createElement("div");
    card.className = "hhr-bubble-result";

    const h = document.createElement("strong");
    h.className = "hhr-bubble-result-title";
    h.textContent = titleText;

    const p = document.createElement("p");
    p.className = "hhr-bubble-result-copy";
    p.textContent = bodyText;

    card.append(h, p, ...extraEls);
    resultNode = card;
    render();
  };

  const render = () => {
    const neighbor = gm.getNeighbor(bubble.neighborId);
    const partner = bubble.problem.partnerNeighborId
      ? gm.getNeighbor(bubble.problem.partnerNeighborId)
      : undefined;

    root.innerHTML = "";
    root.appendChild(renderHeader(bubble.problem.kind));

    if (!neighbor) {
      const empty = document.createElement("div");
      empty.className = "hhr-empty-card";
      empty.textContent = t("bubble.resolved");
      root.appendChild(empty);
      return;
    }

    if (resultNode) {
      root.appendChild(resultNode);
      const doneBtn = document.createElement("button");
      doneBtn.type = "button";
      doneBtn.className = "hhr-btn-secondary";
      doneBtn.dataset.action = "bubble-done";
      doneBtn.textContent = t("news.skip");
      doneBtn.addEventListener("click", () => {
        audio.playTap();
        modalManager.pop();
      });
      root.appendChild(doneBtn);
      return;
    }

    if (bubble.problem.kind === "orange") {
      const snackId = bubble.problem.snackId ?? "snack_latte";
      const sMeta = getSnackCatalogItem(snackId);
      const snackName = t(sMeta.nameKey as Parameters<typeof t>[0]);

      const row = document.createElement("div");
      row.className = "hhr-bubble-hero";
      row.appendChild(renderPortrait(neighbor));

      const snackBox = document.createElement("div");
      snackBox.className = "hhr-bubble-snack-box";
      const sImg = document.createElement("img");
      sImg.src = AssetLoader.resolveAssetUrl(sMeta.spritePath);
      sImg.alt = snackName;
      const sLbl = document.createElement("small");
      sLbl.textContent = snackName;
      snackBox.append(sImg, sLbl);
      row.appendChild(snackBox);

      const copy = document.createElement("p");
      copy.className = "hhr-bubble-copy";
      copy.textContent = t("bubble.orange.desc", { name: neighbor.name, snack: snackName });

      const rewardHint = document.createElement("div");
      rewardHint.className = "hhr-bubble-reward-pill";
      rewardHint.textContent = t("bubble.orange.reward");

      const fulfillBtn = document.createElement("button");
      fulfillBtn.type = "button";
      fulfillBtn.className = "hhr-btn-primary";
      fulfillBtn.dataset.action = "bubble-orange-fulfill";
      fulfillBtn.textContent = t("bubble.orange.action");
      fulfillBtn.addEventListener("click", () => {
        const res = gm.resolveOrangeProblem(neighbor.id);
        if (!res) return;
        audio.playPerfect();
        audio.haptic(14);
        const crysText = res.crystals > 0 ? ` +${Math.floor(res.crystals)} ${t("hud.crystals")}!` : "";
        const copyText =
          t("bubble.orange.done", {
            name: neighbor.name,
            coins: res.coins,
            xp: res.xp,
          }) +
          crysText +
          renderPocketGiftLine(res.giftedItems, neighbor.name);
        onToast?.(copyText);
        showResultCard(t("bubble.orange.done_title"), copyText);
      });

      root.append(row, copy, rewardHint, fulfillBtn);
      return;
    }

    if (bubble.problem.kind === "blue") {
      const duo = document.createElement("div");
      duo.className = "hhr-bubble-duo";
      duo.appendChild(renderPortrait(neighbor));
      const mid = document.createElement("img");
      mid.className = "hhr-bubble-mid-icon";
      mid.src = AssetLoader.resolveAssetUrl("assets/sprites/social/bubble_blue.png");
      mid.alt = "Mediation";
      duo.appendChild(mid);
      if (partner) {
        duo.appendChild(renderPortrait(partner));
      }

      const zeroPill = document.createElement("div");
      zeroPill.className = "hhr-bubble-reward-pill is-blue";
      zeroPill.textContent = t("bubble.zero_penalty");

      const copy = document.createElement("p");
      copy.className = "hhr-bubble-copy";
      copy.textContent = t("bubble.blue.desc", {
        a: neighbor.name,
        b: partner?.name ?? t("menu.neighbors"),
      });

      const choices = document.createElement("div");
      choices.className = "hhr-bubble-choices";

      const handlePick = (choice: "tea" | "listen") => {
        const res = gm.resolveBlueProblem(neighbor.id, choice);
        if (!res) return;
        audio.playPerfect();
        audio.haptic(16);
        const doneText =
          t("bubble.blue.done", {
            a: res.neighborName,
            b: res.partnerName,
          }) + renderPocketGiftLine(res.giftedItems, res.neighborName);
        onToast?.(t("bubble.blue.toast"));
        showResultCard(t("bubble.blue.done_title"), doneText);
      };

      const teaBtn = document.createElement("button");
      teaBtn.type = "button";
      teaBtn.className = "hhr-btn-primary";
      teaBtn.dataset.action = "bubble-blue-tea";
      teaBtn.textContent = t("bubble.blue.choice_tea");
      teaBtn.addEventListener("click", () => handlePick("tea"));

      const listenBtn = document.createElement("button");
      listenBtn.type = "button";
      listenBtn.className = "hhr-btn-amber";
      listenBtn.dataset.action = "bubble-blue-listen";
      listenBtn.textContent = t("bubble.blue.choice_listen");
      listenBtn.addEventListener("click", () => handlePick("listen"));

      choices.append(teaBtn, listenBtn);
      root.append(duo, zeroPill, copy, choices);
      return;
    }

    // Pink: TOWER-WIDE CRUSH
    if (!partner) {
      const empty = document.createElement("div");
      empty.className = "hhr-empty-card";
      empty.textContent = t("bubble.resolved");
      root.appendChild(empty);
      return;
    }

    const compat = computeCompatibility(neighbor, partner);
    const duo = document.createElement("div");
    duo.className = "hhr-bubble-duo";
    duo.appendChild(renderPortrait(neighbor));
    const heartWrap = document.createElement("div");
    heartWrap.className = "hhr-compat-center";
    const hImg = document.createElement("img");
    hImg.className = "hhr-bubble-mid-icon";
    hImg.src = AssetLoader.resolveAssetUrl("assets/sprites/social/bubble_pink.png");
    hImg.alt = "Crush";
    const pct = document.createElement("span");
    pct.className = "hhr-bubble-compat-pill";
    pct.textContent = `${compat.score}%`;
    heartWrap.append(hImg, pct);
    duo.appendChild(heartWrap);
    duo.appendChild(renderPortrait(partner));

    const copy = document.createElement("p");
    copy.className = "hhr-bubble-copy";
    copy.textContent = t("bubble.pink.desc", { a: neighbor.name, b: partner.name });

    const choices = document.createElement("div");
    choices.className = "hhr-bubble-choices";

    const styles: ReadonlyArray<{ id: "sweet" | "goofy" | "bold"; cls: string }> = [
      { id: "sweet", cls: "hhr-btn-primary" },
      { id: "goofy", cls: "hhr-btn-amber" },
      { id: "bold", cls: "hhr-btn-secondary" },
    ];

    for (const s of styles) {
      const chance = gm.getPinkCrushChance(neighbor, partner, s.id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = s.cls;
      btn.dataset.action = `bubble-pink-${s.id}`;
      btn.textContent = `${t(`bubble.pink.${s.id}` as Parameters<typeof t>[0])} (${chance}%)`;
      btn.addEventListener("click", () => {
        const res = gm.resolvePinkCrush(neighbor.id, s.id);
        if (!res) return;
        if (res.accepted) {
          audio.playPerfect();
          audio.haptic(20);
          const extras: HTMLElement[] = [];

          if (!res.alreadyRoommates) {
            const moveBtn = document.createElement("button");
            moveBtn.type = "button";
            moveBtn.className = "hhr-btn-primary";
            moveBtn.dataset.action = "bubble-move-together";
            moveBtn.textContent = t("bubble.pink.move_together");
            moveBtn.addEventListener("click", () => {
              if (movedIn) return;
              const moved = gm.moveCoupleInTogether(res.neighborId, res.partnerId);
              if (moved.ok) {
                movedIn = true;
                audio.playCoin();
                moveBtn.disabled = true;
                moveBtn.textContent = t("bubble.pink.moved_done", { floor: moved.floorIndex });
                onMovedInTogether?.(moved.floorIndex);
                onToast?.(
                  moved.swappedName
                    ? t("bubble.pink.moved_swap_toast", {
                        a: res.neighborName,
                        b: res.partnerName,
                        swapped: moved.swappedName,
                      })
                    : t("bubble.pink.moved_toast", {
                        a: res.neighborName,
                        b: res.partnerName,
                        floor: moved.floorIndex,
                      }),
                );
              }
            });
            extras.push(moveBtn);
          }

          const newsHeadline = t("bubble.pink.news_headline", {
            a: res.neighborName,
            b: res.partnerName,
          });
          const newsBtn = document.createElement("button");
          newsBtn.type = "button";
          newsBtn.className = "hhr-btn-amber";
          newsBtn.dataset.action = "bubble-read-news";
          newsBtn.textContent = t("bubble.pink.read_news");
          newsBtn.addEventListener("click", () => {
            openNewsFlashModal({
              modalManager,
              customHeadline: newsHeadline,
            });
          });
          extras.push(newsBtn);

          onToast?.(t("bubble.pink.couple_toast", { a: res.neighborName, b: res.partnerName }));
          showResultCard(
            t("bubble.pink.success_title"),
            t("bubble.pink.success_desc", { a: res.neighborName, b: res.partnerName }),
            extras,
          );
        } else {
          audio.playTap();
          showResultCard(
            t("bubble.pink.pal_title"),
            t("bubble.pink.pal_desc", { a: res.neighborName, b: res.partnerName }),
          );
        }
      });
      choices.appendChild(btn);
    }

    root.append(duo, copy, choices);
  };

  const offLang = I18n.onLanguageChanged(() => render());
  render();

  modalManager.push({
    id: `problem_bubble_${bubble.neighborId}`,
    element: root,
    dismissOnBackdrop: true,
    onClose: () => {
      offLang();
    },
  });
}
