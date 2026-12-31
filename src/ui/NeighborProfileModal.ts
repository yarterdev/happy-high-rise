import { HAT_CATALOG } from "../config/CosmeticCatalog";
import { getAccessoryOffsetY } from "../data/visualCatalog";
import { AssetLoader } from "../engine/AssetLoader";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { I18n, t } from "../systems/I18n";
import { getPocketItemCatalogEntry, xpForNextHappinessLevel } from "../systems/SocialSystem";
import { openCompatibilityModal } from "./CompatibilityModal";
import type { ModalManager } from "./ModalManager";

export interface OpenNeighborProfileOptions {
  modalManager: ModalManager;
  neighborId: string;
  onPanToFloor?: (floorIndex: number) => void;
  onOpenApartment?: (floorIndex: number) => void;
  onOpenWorkplace?: (floorIndex: number) => void;
  onShareNeighbor?: (neighborId: string) => void;
}

/**
 * Step 15B: Tappable Neighbor Profile Card (cozy oak/walnut wood + cream parchment).
 * Opened by tapping a Neighbor sprite directly inside any floor OR from the Neighbor Directory.
 */
export function openNeighborProfileModal(options: OpenNeighborProfileOptions): void {
  const { modalManager, neighborId, onPanToFloor, onOpenApartment, onOpenWorkplace, onShareNeighbor } = options;
  const gm = GameManager.getInstance();
  const audio = AudioManager.getInstance();

  const root = document.createElement("div");
  root.className = "hhr-modal hhr-profile-modal";

  const render = () => {
    const n = gm.getNeighbor(neighborId);
    root.innerHTML = "";
    if (!n) {
      modalManager.pop();
      return;
    }

    const header = document.createElement("div");
    header.className = "hhr-modal-header";
    const title = document.createElement("h2");
    title.className = "hhr-modal-title";
    title.textContent = n.name;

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

    // Top identity card: sprite + hat thumbnail + meta chips
    const hero = document.createElement("div");
    hero.className = "hhr-profile-hero";

    const thumbWrap = document.createElement("div");
    thumbWrap.className = "hhr-profile-avatar";
    const spriteBox = document.createElement("div");
    spriteBox.className = "hhr-avatar-sprite-box";
    const bodyImg = document.createElement("img");
    bodyImg.className = "hhr-avatar-body";
    bodyImg.src = AssetLoader.resolveAssetUrl(`assets/sprites/animals/${n.species}.png`);
    bodyImg.alt = n.name;
    bodyImg.draggable = false;
    spriteBox.appendChild(bodyImg);
    if (n.hatId && n.hatId !== "none") {
      const hatImg = document.createElement("img");
      hatImg.src = AssetLoader.resolveAssetUrl(`assets/sprites/hats/${n.hatId}.png`);
      hatImg.alt = "";
      hatImg.className = "hhr-avatar-acc";
      hatImg.style.top = `${(getAccessoryOffsetY(n.species, n.hatId) / 22) * 100}%`;
      hatImg.draggable = false;
      spriteBox.appendChild(hatImg);
    }
    thumbWrap.appendChild(spriteBox);

    const meta = document.createElement("div");
    meta.className = "hhr-profile-meta";
    const speciesLine = document.createElement("div");
    speciesLine.className = "hhr-profile-species";
    speciesLine.textContent = `${n.species.replace(/_/g, " ").toUpperCase()} • ${t(`personality.${n.personality}` as Parameters<typeof t>[0]).toUpperCase()}`;

    const hatMeta = HAT_CATALOG.find((h) => h.id === n.hatId);
    const hatLine = document.createElement("div");
    hatLine.className = "hhr-profile-sub";
    hatLine.textContent = `${t("profile.hat")}: ${hatMeta ? t(hatMeta.nameKey as Parameters<typeof t>[0]) : "—"}`;

    const partner = n.partnerId ? gm.getNeighbor(n.partnerId) : null;
    const coupleLine = document.createElement("div");
    coupleLine.className = "hhr-profile-sub";
    if (n.relationshipStatus === "couple" && partner) {
      coupleLine.textContent = `${t("profile.couple")}: ♥ ${partner.name}`;
    } else if (n.relationshipStatus === "roommates") {
      coupleLine.textContent = `${t("profile.status")}: ${t("neighbor.roommates")}`;
    } else {
      coupleLine.textContent = `${t("profile.status")}: ${t("res.single")}`;
    }

    // Happiness level + bar
    const happyRow = document.createElement("div");
    happyRow.className = "hhr-happy-row";
    const lvLbl = document.createElement("span");
    lvLbl.className = "hhr-happy-lv";
    lvLbl.textContent = t("social.happiness_lv", { lv: n.happinessLevel });
    const bar = document.createElement("div");
    bar.className = "hhr-happy-bar";
    const fill = document.createElement("div");
    fill.className = "hhr-happy-fill";
    const needed = xpForNextHappinessLevel(n.happinessLevel);
    fill.style.width = `${Math.min(100, Math.round((n.happinessXp / Math.max(1, needed)) * 100))}%`;
    bar.appendChild(fill);
    happyRow.append(lvLbl, bar);

    meta.append(speciesLine, hatLine, coupleLine, happyRow);
    hero.append(thumbWrap, meta);
    root.appendChild(hero);

    // Home, Job & Dream Job details
    const infoBox = document.createElement("div");
    infoBox.className = "hhr-profile-info";

    const homeFloor = gm.getFloor(n.homeFloorIndex);
    const workFloor = n.workFloorIndex !== null ? gm.getFloor(n.workFloorIndex) : null;
    const dreamName = gm.getDreamJobName(n);

    const makeRow = (label: string, val: string, highlight = false) => {
      const r = document.createElement("div");
      r.className = "hhr-profile-row";
      const k = document.createElement("span");
      k.className = "hhr-profile-k";
      k.textContent = label;
      const v = document.createElement("strong");
      v.className = `hhr-profile-v${highlight ? " is-dream" : ""}`;
      v.textContent = val;
      r.append(k, v);
      return r;
    };

    infoBox.append(
      makeRow(
        t("profile.apartment"),
        homeFloor ? `F${homeFloor.floorIndex} ${homeFloor.name}` : `F${n.homeFloorIndex}`,
      ),
      makeRow(
        t("profile.job"),
        workFloor ? `F${workFloor.floorIndex} ${workFloor.name}` : t("neighbor.unemployed"),
        n.dreamJobActive,
      ),
      makeRow(
        t("profile.dream_job"),
        `${dreamName}${n.dreamJobActive ? " ★" : ""}`,
        n.dreamJobActive,
      ),
    );
    root.appendChild(infoBox);

    // Pocket items strip
    if (n.pocketItems.length > 0) {
      const pocketWrap = document.createElement("div");
      pocketWrap.className = "hhr-pocket-row";
      for (const pid of n.pocketItems) {
        const spec = getPocketItemCatalogEntry(pid);
        if (!spec) continue;
        const chip = document.createElement("span");
        chip.className = "hhr-pocket-chip";
        const ic = document.createElement("img");
        ic.src = AssetLoader.resolveAssetUrl(spec.spritePath);
        ic.alt = t(spec.nameKey as Parameters<typeof t>[0]);
        ic.draggable = false;
        const lbl = document.createElement("span");
        lbl.textContent = t(spec.nameKey as Parameters<typeof t>[0]);
        chip.append(ic, lbl);
        pocketWrap.appendChild(chip);
      }
      root.appendChild(pocketWrap);
    }

    // Quick actions grid
    const actions = document.createElement("div");
    actions.className = "hhr-profile-actions";

    if (onOpenApartment && homeFloor) {
      const aptBtn = document.createElement("button");
      aptBtn.type = "button";
      aptBtn.className = "hhr-mini-btn is-green";
      aptBtn.textContent = t("profile.open_home");
      aptBtn.addEventListener("click", () => {
        audio.playTap();
        onPanToFloor?.(homeFloor.floorIndex);
        modalManager.pop();
        onOpenApartment(homeFloor.floorIndex);
      });
      actions.appendChild(aptBtn);
    }

    if (onOpenWorkplace && workFloor) {
      const workBtn = document.createElement("button");
      workBtn.type = "button";
      workBtn.className = "hhr-mini-btn is-amber";
      workBtn.textContent = t("profile.open_work");
      workBtn.addEventListener("click", () => {
        audio.playTap();
        onPanToFloor?.(workFloor.floorIndex);
        modalManager.pop();
        onOpenWorkplace(workFloor.floorIndex);
      });
      actions.appendChild(workBtn);
    }

    const matchBtn = document.createElement("button");
    matchBtn.type = "button";
    matchBtn.className = "hhr-mini-btn hhr-match-btn";
    const hImg = document.createElement("img");
    hImg.src = AssetLoader.resolveAssetUrl("assets/sprites/icons/heart_pink.png");
    hImg.alt = "";
    hImg.className = "hhr-btn-inline-icon";
    hImg.draggable = false;
    const mLbl = document.createElement("span");
    mLbl.textContent = t("social.compat_btn");
    matchBtn.append(hImg, mLbl);
    matchBtn.addEventListener("click", () => {
      audio.playTap();
      openCompatibilityModal({ modalManager, initialAId: n.id });
    });
    actions.appendChild(matchBtn);

    if (onShareNeighbor) {
      const shareBtn = document.createElement("button");
      shareBtn.type = "button";
      shareBtn.className = "hhr-mini-btn is-amber";
      shareBtn.dataset.profileShare = n.id;
      shareBtn.textContent = t("profile.share_btn");
      shareBtn.addEventListener("click", () => {
        audio.playTap();
        modalManager.pop();
        onShareNeighbor(n.id);
      });
      actions.appendChild(shareBtn);
    }

    root.appendChild(actions);
  };

  const offState = gm.on("stateChanged", render);
  const offLang = I18n.onLanguageChanged(render);
  render();

  modalManager.push({
    id: `neighbor_profile_${neighborId}`,
    element: root,
    dismissOnBackdrop: true,
    onClose: () => {
      offState();
      offLang();
    },
  });
}
