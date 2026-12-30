import { AssetLoader } from "../engine/AssetLoader";
import { getHeadTopOffset } from "../entities/NPCEntity";
import type { CommercialCategory, FloorData, NeighborData } from "../models/GameTypes";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import { I18n, t } from "../systems/I18n";
import { SkyWeatherSystem } from "../systems/SkyWeatherSystem";
import { getPocketItemCatalogEntry, SNACK_CATALOG } from "../systems/SocialSystem";
import { getFloorSynergies } from "../systems/SynergySystem";
import { createInlineCurrency } from "./CurrencyUI";
import type { ModalManager } from "./ModalManager";

export interface OpenCommercialInspectOptions {
  modalManager: ModalManager;
  floorIndex: number;
  onStartRestock?: (floorIndex: number, tier: 1 | 2 | 3) => void;
  onToast?: (msg: string) => void;
}

function formatShortTime(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return mins > 0 ? `${mins}:${String(secs).padStart(2, "0")}` : `${secs}s`;
}

/**
 * Inspect modal for built Commercial floors (Step 7):
 * - Inline floor rename
 * - 3 worker slots (unlocking Tiers 1-3) with On Break picker highlighting skill / Dream Job / Couple matches
 * - 3 stock tier cards with RESTOCK button and live restock countdown
 * - Floor Manager (15 Crystals) & AUTO-STOCK toggle (free with Lv.10 worker or Manager)
 * - Red [X] close button strictly unsubscribing all listeners
 */
export function openCommercialInspectModal(options: OpenCommercialInspectOptions): void {
  const { modalManager, floorIndex, onStartRestock, onToast } = options;
  const gm = GameManager.getInstance();

  let renaming = false;
  let pickingSlot: 0 | 1 | 2 | null = null;
  let statusMsg: string | null = null;
  let statusTimer: number | null = null;

  const root = document.createElement("div");
  root.className = "hhr-modal hhr-com-modal";

  const showStatus = (msg: string) => {
    statusMsg = msg;
    if (statusTimer !== null) window.clearTimeout(statusTimer);
    render();
    statusTimer = window.setTimeout(() => {
      statusMsg = null;
      statusTimer = null;
      render();
    }, 1800);
    onToast?.(msg);
  };

  const renderSpriteThumb = (neighbor: NeighborData): HTMLElement => {
    const wrap = document.createElement("div");
    wrap.className = "hhr-worker-thumb";

    const species = document.createElement("img");
    species.className = "hhr-worker-species";
    species.src = AssetLoader.resolveAssetUrl(`assets/sprites/animals/${neighbor.species}.png`);
    species.alt = neighbor.name;
    wrap.appendChild(species);

    if (neighbor.hatId && neighbor.hatId !== "none") {
      const hat = document.createElement("img");
      hat.className = "hhr-worker-hat";
      hat.src = AssetLoader.resolveAssetUrl(`assets/sprites/hats/${neighbor.hatId}.png`);
      hat.alt = neighbor.hatId;
      hat.style.setProperty("--hat-head-offset", String(getHeadTopOffset(neighbor.species)));
      wrap.appendChild(hat);
    }

    return wrap;
  };

  const isCouplePartnerOnFloor = (floor: FloorData, neighbor: NeighborData): boolean => {
    if (neighbor.relationshipStatus !== "couple" || !neighbor.partnerId) return false;
    return floor.workerIds.includes(neighbor.partnerId);
  };

  const renderHeader = (floor: FloorData): HTMLElement => {
    const header = document.createElement("div");
    header.className = "hhr-modal-header hhr-res-header";

    if (renaming) {
      const form = document.createElement("form");
      form.className = "hhr-rename-form";

      const input = document.createElement("input");
      input.type = "text";
      input.className = "hhr-rename-input";
      input.maxLength = 18;
      input.value = floor.name;
      input.placeholder = t("res.rename_placeholder");
      input.setAttribute("aria-label", t("neighbor.rename"));

      const saveBtn = document.createElement("button");
      saveBtn.type = "submit";
      saveBtn.className = "hhr-mini-btn is-green";
      saveBtn.textContent = t("res.save");

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "hhr-mini-btn";
      cancelBtn.textContent = t("res.cancel");

      form.addEventListener("submit", (e) => {
        e.preventDefault();
        if (gm.renameFloor(floorIndex, input.value)) {
          AudioManager.getInstance().playTap();
          AudioManager.getInstance().haptic(8);
        }
        renaming = false;
        render();
      });
      cancelBtn.addEventListener("click", () => {
        renaming = false;
        render();
      });
      input.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          renaming = false;
          render();
        }
      });

      form.append(input, saveBtn, cancelBtn);
      header.appendChild(form);
      window.setTimeout(() => input.focus(), 0);
    } else {
      const titleGroup = document.createElement("div");
      titleGroup.className = "hhr-res-title-group";

      const title = document.createElement("h2");
      title.className = "hhr-modal-title";
      title.textContent = `F${floor.floorIndex} ${floor.name}`;

      const renameBtn = document.createElement("button");
      renameBtn.type = "button";
      renameBtn.className = "hhr-mini-btn hhr-rename-btn";
      renameBtn.textContent = t("neighbor.rename");
      renameBtn.addEventListener("click", () => {
        AudioManager.getInstance().playTap();
        renaming = true;
        render();
      });

      titleGroup.append(title, renameBtn);
      header.appendChild(titleGroup);
    }

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "hhr-btn-close";
    closeBtn.textContent = "X";
    closeBtn.setAttribute("aria-label", t("menu.close"));
    closeBtn.addEventListener("click", () => {
      AudioManager.getInstance().playTap();
      modalManager.pop();
    });
    header.appendChild(closeBtn);

    return header;
  };

  const renderWorkers = (floor: FloorData): HTMLElement => {
    const section = document.createElement("div");
    section.className = "hhr-res-section";
    const cat = floor.type as CommercialCategory;

    const lbl = document.createElement("div");
    lbl.className = "hhr-section-label";
    lbl.textContent = t("com.workers");
    section.appendChild(lbl);

    for (const slot of [0, 1, 2] as const) {
      const workerId = floor.workerIds[slot];
      const worker = workerId ? gm.getNeighbor(workerId) : undefined;
      const row = document.createElement("div");
      row.className = "hhr-worker-row";
      row.dataset.slot = String(slot);

      if (worker) {
        row.appendChild(renderSpriteThumb(worker));
        const info = document.createElement("div");
        info.className = "hhr-nbr-meta";
        const nameLine = document.createElement("div");
        nameLine.className = "hhr-nbr-name-line";
        const nm = document.createElement("strong");
        nm.textContent = worker.name;
        const sk = document.createElement("span");
        sk.className = "hhr-skill-chip";
        sk.textContent = `Lv.${worker.skills[cat] ?? 0}`;
        nameLine.append(nm, sk);

        if (worker.dreamJobActive) {
          const dBadge = document.createElement("span");
          dBadge.className = "hhr-dream-pip";
          dBadge.textContent = t("com.dream_active");
          nameLine.appendChild(dBadge);
        }
        if (isCouplePartnerOnFloor(floor, worker)) {
          const cBadge = document.createElement("span");
          cBadge.className = "hhr-rel-badge is-couple";
          cBadge.textContent = `♥ ${t("com.couple_bonus")}`;
          nameLine.appendChild(cBadge);
        }

        const sub = document.createElement("small");
        sub.className = "hhr-nbr-sub";
        sub.textContent = t("com.slot", { slot: slot + 1 });
        info.append(nameLine, sub);

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "hhr-mini-btn hhr-evict-btn";
        removeBtn.textContent = t("com.unassign");
        removeBtn.addEventListener("click", () => {
          AudioManager.getInstance().playTap();
          gm.unassignWorker(floorIndex, slot);
        });

        row.append(info, removeBtn);
      } else {
        const emptyInfo = document.createElement("div");
        emptyInfo.className = "hhr-nbr-meta";
        const et = document.createElement("strong");
        et.textContent = `${t("com.slot", { slot: slot + 1 })} — ${t("neighbor.unemployed")}`;
        emptyInfo.appendChild(et);

        const hireBtn = document.createElement("button");
        hireBtn.type = "button";
        hireBtn.className = `hhr-mini-btn${pickingSlot === slot ? " is-danger" : " is-green"}`;
        hireBtn.textContent = pickingSlot === slot ? t("res.cancel") : t("com.hire");
        hireBtn.addEventListener("click", () => {
          AudioManager.getInstance().playTap();
          pickingSlot = pickingSlot === slot ? null : slot;
          render();
        });

        row.append(emptyInfo, hireBtn);
      }

      section.appendChild(row);

      if (!worker && pickingSlot === slot) {
        const picker = document.createElement("div");
        picker.className = "hhr-worker-picker";
        const head = document.createElement("div");
        head.className = "hhr-nbr-sub";
        head.textContent = t("com.pick_worker");
        picker.appendChild(head);

        const candidates = gm
          .getUnemployedNeighbors()
          .sort((a, b) => {
            const aDream = a.dreamJobFloorId === floor.id ? 100 : 0;
            const bDream = b.dreamJobFloorId === floor.id ? 100 : 0;
            const aCouple = isCouplePartnerOnFloor(floor, a) ? 50 : 0;
            const bCouple = isCouplePartnerOnFloor(floor, b) ? 50 : 0;
            return bDream + bCouple + (b.skills[cat] ?? 0) - (aDream + aCouple + (a.skills[cat] ?? 0));
          });

        if (candidates.length === 0) {
          const none = document.createElement("div");
          none.className = "hhr-nbr-sub";
          none.textContent = t("com.no_unemployed");
          picker.appendChild(none);
        } else {
          for (const cand of candidates) {
            const dreamMatch = cand.dreamJobFloorId === floor.id;
            const coupleMatch = isCouplePartnerOnFloor(floor, cand);
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `hhr-cand-btn${dreamMatch ? " is-dream" : ""}`;
            btn.dataset.neighborId = cand.id;

            btn.appendChild(renderSpriteThumb(cand));
            const meta = document.createElement("div");
            meta.className = "hhr-nbr-meta";
            const line = document.createElement("div");
            line.className = "hhr-nbr-name-line";
            const nm = document.createElement("strong");
            nm.textContent = cand.name;
            const sk = document.createElement("span");
            sk.className = "hhr-skill-chip";
            sk.textContent = `Lv.${cand.skills[cat] ?? 0}`;
            line.append(nm, sk);
            if (dreamMatch) {
              const db = document.createElement("span");
              db.className = "hhr-dream-pip";
              db.textContent = cand.dreamJobRewarded ? t("com.dream_active") : t("com.dream_match");
              line.appendChild(db);
            }
            if (coupleMatch) {
              const cb = document.createElement("span");
              cb.className = "hhr-rel-badge is-couple";
              cb.textContent = `♥ ${t("com.couple_match")}`;
              line.appendChild(cb);
            }
            meta.appendChild(line);
            btn.appendChild(meta);

            btn.addEventListener("click", () => {
              const res = gm.assignWorker(floorIndex, slot, cand.id);
              pickingSlot = null;
              if (res.ok) {
                if (res.dreamBonusAwarded) {
                  AudioManager.getInstance().playPerfect();
                  AudioManager.getInstance().haptic(15);
                  let msg = t("com.dream_reward_toast");
                  if (res.giftedPocketItem) {
                    const pMeta = getPocketItemCatalogEntry(res.giftedPocketItem);
                    msg += ` • ${t("social.pocket_gifted", {
                      name: cand.name,
                      item: t(pMeta.nameKey as Parameters<typeof t>[0]),
                    })}`;
                  }
                  showStatus(msg);
                } else {
                  AudioManager.getInstance().playTap();
                  AudioManager.getInstance().haptic(8);
                  render();
                }
              }
            });
            picker.appendChild(btn);
          }
        }
        section.appendChild(picker);
      }
    }

    return section;
  };

  const renderTiers = (floor: FloorData): HTMLElement => {
    const section = document.createElement("div");
    section.className = "hhr-res-section";

    const lbl = document.createElement("div");
    lbl.className = "hhr-section-label";
    lbl.textContent = t("com.tiers");
    section.appendChild(lbl);

    for (const tier of floor.stockTiers) {
      const idx = (tier.tier - 1) as 0 | 1 | 2;
      const unlocked = gm.isTierUnlocked(floor, idx);
      const card = document.createElement("div");
      card.className = `hhr-tier-card${unlocked ? "" : " is-locked"}`;
      card.dataset.tier = String(tier.tier);

      const left = document.createElement("div");
      left.className = "hhr-nbr-meta";
      const name = document.createElement("strong");
      name.textContent = `${tier.tier}. ${tier.name}`;
      left.appendChild(name);

      if (!unlocked) {
        const lock = document.createElement("small");
        lock.className = "hhr-nbr-sub";
        lock.textContent = t("com.tier_locked", { slot: tier.tier });
        left.appendChild(lock);
      } else {
        const bar = document.createElement("div");
        bar.className = "hhr-stock-bar";
        const fill = document.createElement("div");
        fill.className = "hhr-stock-bar-fill";
        const pct = Math.max(0, Math.min(100, (tier.currentQuantity / Math.max(1, tier.maxQuantity)) * 100));
        fill.style.width = `${pct}%`;
        bar.appendChild(fill);
        left.appendChild(bar);

        const stats = document.createElement("small");
        stats.className = "hhr-nbr-sub";
        const qSuffix = tier.qualityMultiplier > 1 ? ` • ${tier.qualityMultiplier.toFixed(1)}x` : "";
        stats.append(
          `${t("com.stocked", { qty: tier.currentQuantity, max: tier.maxQuantity })} • `,
          createInlineCurrency("coin", tier.unitValue, { suffix: "/ea" }),
        );
        if (qSuffix) stats.append(qSuffix);
        left.appendChild(stats);
      }

      card.appendChild(left);

      if (unlocked) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "hhr-mini-btn hhr-restock-btn";
        if (tier.restocking) {
          btn.disabled = true;
          btn.textContent = t("com.restocking", { time: formatShortTime(tier.restockRemainingSec) });
        } else if (tier.currentQuantity > 0) {
          btn.disabled = true;
          btn.classList.add("is-green");
          btn.textContent = `${Math.round((tier.currentQuantity / tier.maxQuantity) * 100)}%`;
        } else {
          btn.classList.add("is-amber");
          btn.append(
            `${t("shop.restock")} `,
            createInlineCurrency("coin", tier.restockCost),
          );
          btn.addEventListener("click", () => {
            if (onStartRestock) {
              AudioManager.getInstance().playTap();
              AudioManager.getInstance().haptic(8);
              onStartRestock(floorIndex, tier.tier);
              return;
            }
            if (!gm.startRestockTier(floorIndex, tier.tier)) {
              AudioManager.getInstance().playError();
              showStatus(t("res.not_enough_coins", { cost: tier.restockCost }));
              return;
            }
            AudioManager.getInstance().playCoin();
            AudioManager.getInstance().haptic(8);
          });
        }
        card.appendChild(btn);
      }

      section.appendChild(card);
    }

    return section;
  };

  const renderUpgrades = (floor: FloorData): HTMLElement => {
    const wrap = document.createElement("div");
    wrap.className = "hhr-com-upgrades";

    const mgrBtn = document.createElement("button");
    mgrBtn.type = "button";
    mgrBtn.className = floor.hasManager ? "hhr-mini-btn is-green" : "hhr-btn-secondary";
    mgrBtn.disabled = floor.hasManager;
    mgrBtn.textContent = floor.hasManager ? t("com.manager_active") : t("com.manager_btn");
    if (!floor.hasManager) {
      mgrBtn.addEventListener("click", () => {
        if (!gm.buyFloorManager(floorIndex)) {
          AudioManager.getInstance().playError();
          showStatus(t("com.need_crystals", { cost: 15 }));
          return;
        }
        AudioManager.getInstance().playPerfect();
        AudioManager.getInstance().haptic(12);
      });
    }

    const canAuto = gm.canUseAutoStock(floor);
    const autoBtn = document.createElement("button");
    autoBtn.type = "button";
    autoBtn.className = floor.autoStockEnabled ? "hhr-btn-primary" : "hhr-btn-secondary";
    autoBtn.disabled = !canAuto && !floor.autoStockEnabled;
    autoBtn.textContent = !canAuto
      ? t("com.auto_stock_locked")
      : floor.autoStockEnabled
        ? t("com.auto_stock_on")
        : t("com.auto_stock_off");
    autoBtn.addEventListener("click", () => {
      if (gm.toggleAutoStock(floorIndex)) {
        AudioManager.getInstance().playTap();
      }
    });

    wrap.append(mgrBtn, autoBtn);
    return wrap;
  };

  const renderSnackShop = (): HTMLElement => {
    const section = document.createElement("div");
    section.className = "hhr-res-section hhr-snack-shop";

    const lbl = document.createElement("div");
    lbl.className = "hhr-section-label";
    lbl.textContent = t("social.snack_shop");
    section.appendChild(lbl);

    const hint = document.createElement("small");
    hint.className = "hhr-nbr-sub";
    hint.textContent = t("social.snack_shop_hint");
    section.appendChild(hint);

    const list = document.createElement("div");
    list.className = "hhr-shop-snack-list";

    for (const sItem of SNACK_CATALOG) {
      const row = document.createElement("div");
      row.className = "hhr-shop-snack-row";
      row.dataset.shopSnack = sItem.id;

      const sImg = document.createElement("img");
      sImg.className = "hhr-shop-snack-img";
      sImg.src = AssetLoader.resolveAssetUrl(sItem.spritePath);
      sImg.alt = t(sItem.nameKey as Parameters<typeof t>[0]);

      const info = document.createElement("div");
      info.className = "hhr-nbr-meta";
      const nm = document.createElement("strong");
      nm.textContent = t(sItem.nameKey as Parameters<typeof t>[0]);
      const owned = document.createElement("small");
      owned.className = "hhr-nbr-sub";
      owned.textContent = t("social.pantry_count", { count: gm.getSnackCount(sItem.id) });
      info.append(nm, owned);

      const buyBtn = document.createElement("button");
      buyBtn.type = "button";
      buyBtn.className = "hhr-mini-btn is-green";
      buyBtn.dataset.buySnack = sItem.id;
      buyBtn.append(
        `${t("social.buy")} `,
        createInlineCurrency("coin", sItem.costCoins),
      );
      buyBtn.addEventListener("click", () => {
        if (gm.buySnack(sItem.id, 1)) {
          AudioManager.getInstance().playCoin();
          AudioManager.getInstance().haptic(8);
          showStatus(
            `${t(sItem.nameKey as Parameters<typeof t>[0])} +1`,
          );
        } else {
          AudioManager.getInstance().playError();
          showStatus(t("res.not_enough_coins", { cost: sItem.costCoins }));
        }
      });

      row.append(sImg, info, buyBtn);
      list.appendChild(row);
    }

    section.appendChild(list);
    return section;
  };

  const render = () => {
    const floor = gm.getFloor(floorIndex);
    if (!floor || !gm.isCommercialFloor(floor) || floor.constructionRemainingSec > 0) {
      modalManager.pop();
      return;
    }

    root.innerHTML = "";
    root.appendChild(renderHeader(floor));

    const synergies = getFloorSynergies(gm.getState().floors, floor.floorIndex);
    const showCozyRush = floor.type === "food" && SkyWeatherSystem.getInstance().isCozyRain();
    if (showCozyRush || synergies.length > 0) {
      const strip = document.createElement("div");
      strip.className = "hhr-synergy-strip";
      if (showCozyRush) {
        const rush = document.createElement("span");
        rush.className = "hhr-synergy-pill is-rain";
        rush.textContent = t("weather.cozy_rush");
        strip.appendChild(rush);
      }
      for (const s of synergies) {
        const pill = document.createElement("span");
        pill.className = "hhr-synergy-pill";
        pill.textContent = t(s.rule.labelKey);
        strip.appendChild(pill);
      }
      root.appendChild(strip);
    }

    if (statusMsg) {
      const alert = document.createElement("div");
      alert.className = "hhr-res-status";
      alert.textContent = statusMsg;
      root.appendChild(alert);
    }
    root.appendChild(renderWorkers(floor));
    root.appendChild(renderTiers(floor));
    if (floor.type === "food") {
      root.appendChild(renderSnackShop());
    }
    root.appendChild(renderUpgrades(floor));
  };

  const offState = gm.on("stateChanged", () => {
    if (!renaming) render();
  });
  const offLang = I18n.onLanguageChanged(() => render());
  // Keep live restock countdowns ticking while modal stays open
  const restockRefresh = window.setInterval(() => {
    const floor = gm.getFloor(floorIndex);
    if (!floor || renaming) return;
    if (floor.stockTiers.some((st) => st.restocking)) {
      render();
    }
  }, 500);

  render();

  modalManager.push({
    id: `com_inspect_${floorIndex}`,
    element: root,
    dismissOnBackdrop: true,
    onClose: () => {
      offState();
      offLang();
      window.clearInterval(restockRefresh);
      if (statusTimer !== null) {
        window.clearTimeout(statusTimer);
        statusTimer = null;
      }
    },
  });
}
