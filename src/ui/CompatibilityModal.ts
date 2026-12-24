import { AssetLoader } from "../engine/AssetLoader";
import { getHeadTopOffset } from "../entities/NPCEntity";
import type { NeighborData } from "../models/GameTypes";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { I18n, t } from "../systems/I18n";
import { computeCompatibility, getSnackCatalogItem } from "../systems/SocialSystem";
import type { ModalManager } from "./ModalManager";

export interface OpenCompatibilityModalOptions {
  modalManager: ModalManager;
  initialAId?: string;
  initialBId?: string;
}

/**
 * Step 13A Compatibility Tester Modal:
 * - Cozy oak/walnut wood + cream parchment styling matching Happy High-Rise
 * - Deterministic symmetric 1–100% score for any two Neighbors
 * - Shows both animal sprites + hats, personality pills, shared snack favorites,
 *   and a localized forecast blurb.
 */
export function openCompatibilityModal(options: OpenCompatibilityModalOptions): void {
  const { modalManager } = options;
  const gm = GameManager.getInstance();
  const audio = AudioManager.getInstance();

  const initialNeighbors = gm.getState().neighbors;
  let idA = options.initialAId && gm.getNeighbor(options.initialAId)
    ? options.initialAId
    : initialNeighbors[0]?.id ?? "";
  let idB = options.initialBId && gm.getNeighbor(options.initialBId) && options.initialBId !== idA
    ? options.initialBId
    : initialNeighbors.find((n) => n.id !== idA)?.id ?? "";

  const root = document.createElement("div");
  root.className = "hhr-modal hhr-compat-modal";

  const renderPortrait = (neighbor: NeighborData): HTMLElement => {
    const wrap = document.createElement("div");
    wrap.className = "hhr-nbr-portrait hhr-compat-portrait";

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
      hatImg.style.setProperty("--hat-head-offset", String(getHeadTopOffset(neighbor.species)));
      wrap.appendChild(hatImg);
    }

    return wrap;
  };

  const renderPickerCard = (
    labelKey: string,
    selectedId: string,
    excludeId: string,
    neighbors: NeighborData[],
    onSelect: (nextId: string) => void,
    testRole: "a" | "b",
  ): HTMLElement => {
    const card = document.createElement("div");
    card.className = "hhr-compat-card";

    const lbl = document.createElement("div");
    lbl.className = "hhr-compat-role";
    lbl.textContent = t(labelKey as Parameters<typeof t>[0]);
    card.appendChild(lbl);

    const current = neighbors.find((n) => n.id === selectedId) ?? neighbors[0];
    if (current) {
      card.appendChild(renderPortrait(current));

      const name = document.createElement("strong");
      name.className = "hhr-compat-name";
      name.textContent = current.name;
      card.appendChild(name);

      const pers = document.createElement("span");
      pers.className = "hhr-personality-pill";
      pers.textContent = t(`personality.${current.personality}` as Parameters<typeof t>[0]);
      card.appendChild(pers);
    }

    const select = document.createElement("select");
    select.className = "hhr-compat-select";
    select.dataset.compatSelect = testRole;
    select.setAttribute("aria-label", t(labelKey as Parameters<typeof t>[0]));
    for (const n of neighbors) {
      const opt = document.createElement("option");
      opt.value = n.id;
      opt.textContent = n.name;
      opt.selected = n.id === current?.id;
      opt.disabled = n.id === excludeId;
      select.appendChild(opt);
    }
    select.addEventListener("change", () => {
      audio.playTap();
      onSelect(select.value);
    });
    card.appendChild(select);

    return card;
  };

  const render = () => {
    const neighbors = gm.getState().neighbors;
    root.innerHTML = "";

    const header = document.createElement("div");
    header.className = "hhr-modal-header";

    const title = document.createElement("h2");
    title.className = "hhr-modal-title";
    title.textContent = t("social.compat_title");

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

    if (neighbors.length < 2) {
      const empty = document.createElement("div");
      empty.className = "hhr-empty-card";
      empty.textContent = t("social.compat_need_two");
      root.appendChild(empty);
      return;
    }

    if (!neighbors.some((n) => n.id === idA)) idA = neighbors[0].id;
    if (!neighbors.some((n) => n.id === idB) || idB === idA) {
      idB = neighbors.find((n) => n.id !== idA)?.id ?? "";
    }

    const nA = neighbors.find((n) => n.id === idA)!;
    const nB = neighbors.find((n) => n.id === idB)!;

    const duo = document.createElement("div");
    duo.className = "hhr-compat-duo";

    const swapWrap = document.createElement("div");
    swapWrap.className = "hhr-compat-center";
    const heart = document.createElement("img");
    heart.className = "hhr-compat-heart";
    heart.src = AssetLoader.resolveAssetUrl("assets/sprites/social/bubble_pink.png");
    heart.alt = "Compatibility";
    const swapBtn = document.createElement("button");
    swapBtn.type = "button";
    swapBtn.className = "hhr-mini-btn";
    swapBtn.dataset.action = "compat-swap";
    swapBtn.textContent = t("social.compat_swap");
    swapBtn.addEventListener("click", () => {
      audio.playTap();
      const tmp = idA;
      idA = idB;
      idB = tmp;
      render();
    });
    swapWrap.append(heart, swapBtn);

    duo.append(
      renderPickerCard("social.compat_pick_a", idA, idB, neighbors, (v) => {
        idA = v;
        render();
      }, "a"),
      swapWrap,
      renderPickerCard("social.compat_pick_b", idB, idA, neighbors, (v) => {
        idB = v;
        render();
      }, "b"),
    );
    root.appendChild(duo);

    const res = computeCompatibility(nA, nB);

    const resultBox = document.createElement("div");
    resultBox.className = "hhr-compat-result";
    resultBox.dataset.compatScore = String(res.score);

    const scoreRow = document.createElement("div");
    scoreRow.className = "hhr-compat-score-row";

    const scoreNum = document.createElement("div");
    scoreNum.className = "hhr-compat-score";
    scoreNum.textContent = `${res.score}%`;

    const tier = document.createElement("div");
    tier.className = "hhr-compat-tier";
    tier.textContent = t(res.tierKey as Parameters<typeof t>[0]);

    scoreRow.append(scoreNum, tier);
    resultBox.appendChild(scoreRow);

    const meter = document.createElement("div");
    meter.className = "hhr-compat-meter";
    const fill = document.createElement("div");
    fill.className = `hhr-compat-meter-fill${res.score >= 70 ? " is-high" : res.score >= 50 ? " is-mid" : " is-low"}`;
    fill.style.width = `${res.score}%`;
    meter.appendChild(fill);
    resultBox.appendChild(meter);

    const blurb = document.createElement("p");
    blurb.className = "hhr-compat-blurb";
    blurb.textContent = t(res.blurbKey as Parameters<typeof t>[0], {
      a: nA.name,
      b: nB.name,
    });
    resultBox.appendChild(blurb);

    if (res.sharedLikes.length > 0) {
      const sharedRow = document.createElement("div");
      sharedRow.className = "hhr-compat-shared";
      const sl = document.createElement("small");
      sl.textContent = t("social.compat_shared");
      sharedRow.appendChild(sl);
      for (const sId of res.sharedLikes) {
        const meta = getSnackCatalogItem(sId);
        const sImg = document.createElement("img");
        sImg.src = AssetLoader.resolveAssetUrl(meta.spritePath);
        sImg.alt = t(meta.nameKey as Parameters<typeof t>[0]);
        sImg.title = t(meta.nameKey as Parameters<typeof t>[0]);
        sharedRow.appendChild(sImg);
      }
      resultBox.appendChild(sharedRow);
    }

    root.appendChild(resultBox);
  };

  const offState = gm.on("stateChanged", () => render());
  const offLang = I18n.onLanguageChanged(() => render());

  render();

  modalManager.push({
    id: "compatibility_tester_modal",
    element: root,
    dismissOnBackdrop: true,
    onClose: () => {
      offState();
      offLang();
    },
  });
}
