import { AssetLoader } from "../engine/AssetLoader";
import { getAccessoryOffsetY } from "../data/visualCatalog";
import { ALL_SNACKS, type NeighborData, type PhotoEmotionId, type TouristGuestPayload } from "../models/GameTypes";
import { AudioManager } from "../systems/AudioManager";
import { GameManager } from "../systems/GameManager";
import {
  buildGuestShareUrl,
  decodeGuestCode,
  encodeGuestCode,
  MAX_GUEST_PHRASE_LEN,
} from "../systems/GuestCodeSystem";
import { t } from "../systems/I18n";
import {
  renderPhotoBoothCanvas,
  renderTowerPostcard,
  shareOrDownloadPng,
} from "../systems/PostcardExporter";
import type { ModalManager } from "./ModalManager";

export type ShareHubTab = "booth" | "postcard" | "tourist";

export interface OpenPhotoBoothOptions {
  modalManager: ModalManager;
  assets: AssetLoader;
  initialTab?: ShareHubTab;
  initialNeighborId?: string;
  onSpawnTourist: (guest: TouristGuestPayload) => void;
  onPanToLobby?: () => void;
  onToast?: (msg: string) => void;
}

const EMOTION_OPTIONS: ReadonlyArray<{ id: PhotoEmotionId; labelKey: string }> = [
  { id: "none", labelKey: "photo.emo.none" },
  { id: "sparkle", labelKey: "photo.emo.sparkle" },
  { id: "blush", labelKey: "photo.emo.blush" },
  { id: "music_notes", labelKey: "photo.emo.music_notes" },
  { id: "sleepy", labelKey: "photo.emo.sleepy" },
];

/**
 * Step 18 Unified Photo & Share Hub (upgrades v1.0 Photo Mode):
 * - Booth: pick up to 4 Neighbors, any unlocked floor or Rooftop, emotion overlay, export 4x PNG
 * - Postcard: stitch full tower (sub-level -> rooftop) with vintage border & stamps, save/share PNG
 * - Tourist: encode/copy ?guest= Base64URL codes & invite friends' Neighbors as Tourist VIPs
 */
export function openPhotoBoothModal(opts: OpenPhotoBoothOptions): void {
  const {
    modalManager,
    assets,
    initialTab = "booth",
    initialNeighborId,
    onSpawnTourist,
    onPanToLobby,
    onToast,
  } = opts;

  const gm = GameManager.getInstance();
  const audio = AudioManager.getInstance();
  const modalId = "photo_share_hub_v2";

  if (modalManager.isOpen() && modalManager.getActive()?.id === modalId) return;

  let activeTab: ShareHubTab = initialTab;
  const allNeighbors = gm.getState().neighbors;
  let selectedIds: string[] = initialNeighborId
    ? [initialNeighborId]
    : allNeighbors.slice(0, Math.min(2, allNeighbors.length)).map((n) => n.id);
  let selectedLoc: "rooftop" | number = "rooftop";
  let selectedEmotion: PhotoEmotionId = "sparkle";
  let touristNeighborId: string = initialNeighborId || allNeighbors[0]?.id || "";
  let touristPhrase = "Your tower is so cozy!";
  let statusMsg = "";
  let statusIsError = false;

  const root = document.createElement("div");
  root.className = "hhr-modal hhr-share-modal";

  const makeAvatarThumb = (n: Pick<NeighborData, "species" | "hatId" | "name">): HTMLElement => {
    const box = document.createElement("span");
    box.className = "hhr-booth-mini-av";
    const sp = document.createElement("img");
    sp.className = "hhr-avatar-body";
    sp.src = AssetLoader.resolveAssetUrl(`assets/sprites/animals/${n.species}.png`);
    sp.alt = n.name;
    sp.draggable = false;
    box.appendChild(sp);
    if (n.hatId && n.hatId !== "none") {
      const hat = document.createElement("img");
      hat.className = "hhr-avatar-acc";
      hat.src = AssetLoader.resolveAssetUrl(`assets/sprites/hats/${n.hatId}.png`);
      hat.alt = "";
      hat.style.top = `${(getAccessoryOffsetY(n.species, n.hatId) / 22) * 100}%`;
      hat.draggable = false;
      box.appendChild(hat);
    }
    return box;
  };

  const render = () => {
    root.innerHTML = "";
    const state = gm.getState();

    // Header
    const header = document.createElement("div");
    header.className = "hhr-modal-header";
    const title = document.createElement("h2");
    title.className = "hhr-modal-title";
    title.textContent = t("photo.hub_title");
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "hhr-btn-close";
    closeBtn.textContent = "X";
    closeBtn.addEventListener("click", () => {
      audio.playTap();
      modalManager.pop();
    });
    header.append(title, closeBtn);
    root.appendChild(header);

    // 3 Tabs: Booth / Postcard / Tourist
    const tabRow = document.createElement("div");
    tabRow.className = "hhr-tab-row hhr-share-tabs";
    const tabs: Array<{ id: ShareHubTab; label: string }> = [
      { id: "booth", label: t("photo.tab_booth") },
      { id: "postcard", label: t("photo.tab_postcard") },
      { id: "tourist", label: t("photo.tab_tourist") },
    ];
    for (const tb of tabs) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `hhr-tab-btn${activeTab === tb.id ? " is-active" : ""}`;
      btn.dataset.shareTab = tb.id;
      btn.textContent = tb.label;
      btn.addEventListener("click", () => {
        audio.playTap();
        activeTab = tb.id;
        statusMsg = "";
        statusIsError = false;
        render();
      });
      tabRow.appendChild(btn);
    }
    root.appendChild(tabRow);

    const body = document.createElement("div");
    body.className = "hhr-share-body";

    if (activeTab === "booth") {
      const chosenNeighbors = selectedIds
        .map((id) => gm.getNeighbor(id))
        .filter((n): n is NeighborData => Boolean(n))
        .slice(0, 4);

      const previewWrap = document.createElement("div");
      previewWrap.className = "hhr-booth-preview-wrap";
      const preview = renderPhotoBoothCanvas({
        assets,
        location: selectedLoc,
        neighbors: chosenNeighbors,
        emotion: selectedEmotion,
        exportScale: 2,
      });
      preview.canvas.className = "hhr-booth-canvas";
      preview.canvas.dataset.boothPreview = "true";
      previewWrap.appendChild(preview.canvas);
      body.appendChild(previewWrap);

      // Location selector (Rooftop + all unlocked floors)
      const locLbl = document.createElement("div");
      locLbl.className = "hhr-settings-group-label";
      locLbl.textContent = t("photo.location_label");
      const locSel = document.createElement("select");
      locSel.className = "hhr-share-select";
      locSel.dataset.boothLocation = "true";
      locSel.id = "hhr-booth-location";
      const roofOpt = document.createElement("option");
      roofOpt.value = "rooftop";
      roofOpt.textContent = t("photo.loc_rooftop");
      roofOpt.selected = selectedLoc === "rooftop";
      locSel.appendChild(roofOpt);
      for (const fl of [...state.floors].sort((a, b) => b.floorIndex - a.floorIndex)) {
        const opt = document.createElement("option");
        opt.value = String(fl.floorIndex);
        opt.textContent = `${fl.floorIndex < 0 ? `B${Math.abs(fl.floorIndex)}` : `F${fl.floorIndex + 1}`} ${fl.name}`;
        opt.selected = selectedLoc === fl.floorIndex;
        locSel.appendChild(opt);
      }
      locSel.addEventListener("change", () => {
        selectedLoc = locSel.value === "rooftop" ? "rooftop" : Number(locSel.value);
        render();
      });
      body.append(locLbl, locSel);

      // Emotion selector
      const emoLbl = document.createElement("div");
      emoLbl.className = "hhr-settings-group-label";
      emoLbl.textContent = t("photo.emotion_label");
      const emoRow = document.createElement("div");
      emoRow.className = "hhr-emo-row";
      for (const em of EMOTION_OPTIONS) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `hhr-tab-btn${selectedEmotion === em.id ? " is-active" : ""}`;
        btn.dataset.emotionBtn = em.id;
        btn.textContent = t(em.labelKey as Parameters<typeof t>[0]);
        btn.addEventListener("click", () => {
          audio.playTap();
          selectedEmotion = em.id;
          render();
        });
        emoRow.appendChild(btn);
      }
      body.append(emoLbl, emoRow);

      // Neighbor picker (up to 4)
      const pickLbl = document.createElement("div");
      pickLbl.className = "hhr-settings-group-label";
      pickLbl.textContent = t("photo.pick_neighbors", { count: chosenNeighbors.length });
      const chipGrid = document.createElement("div");
      chipGrid.className = "hhr-booth-chips";
      if (state.neighbors.length === 0) {
        const empty = document.createElement("div");
        empty.className = "hhr-menu-hint";
        empty.textContent = t("dir.empty");
        chipGrid.appendChild(empty);
      } else {
        for (const n of state.neighbors) {
          const isOn = selectedIds.includes(n.id);
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = `hhr-booth-chip${isOn ? " is-selected" : ""}`;
          chip.dataset.boothNeighbor = n.id;
          chip.append(makeAvatarThumb(n));
          const nm = document.createElement("span");
          nm.textContent = n.name;
          chip.appendChild(nm);
          chip.addEventListener("click", () => {
            audio.playTap();
            if (isOn) {
              selectedIds = selectedIds.filter((id) => id !== n.id);
            } else if (selectedIds.length < 4) {
              selectedIds = [...selectedIds, n.id];
            } else {
              statusMsg = t("photo.max_4");
              statusIsError = true;
            }
            render();
          });
          chipGrid.appendChild(chip);
        }
      }
      body.append(pickLbl, chipGrid);

      const exportBtn = document.createElement("button");
      exportBtn.type = "button";
      exportBtn.className = "hhr-mini-btn is-green hhr-share-cta";
      exportBtn.dataset.boothExport = "true";
      exportBtn.textContent = t("photo.export_4x");
      exportBtn.addEventListener("click", async () => {
        audio.playPerfect();
        const hiRes = renderPhotoBoothCanvas({
          assets,
          location: selectedLoc,
          neighbors: chosenNeighbors,
          emotion: selectedEmotion,
          exportScale: 4,
        });
        const mode = await shareOrDownloadPng(
          hiRes.canvas,
          `happy-high-rise-booth-4x.png`,
          "Happy High-Rise Photo Booth",
        );
        statusMsg = t(mode === "shared" ? "photo.shared_ok" : "photo.saved_ok", {
          dims: `${hiRes.width}×${hiRes.height}`,
        });
        statusIsError = false;
        onToast?.(statusMsg);
        render();
      });
      body.appendChild(exportBtn);
    } else if (activeTab === "postcard") {
      // Editable Tower Name
      const nameLbl = document.createElement("label");
      nameLbl.className = "hhr-settings-group-label";
      nameLbl.htmlFor = "hhr-tower-name-input";
      nameLbl.textContent = t("postcard.tower_name_label");
      const nameRow = document.createElement("div");
      nameRow.className = "hhr-share-inline-row hhr-share-name-row";
      const nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.id = "hhr-tower-name-input";
      nameInput.name = "towerName";
      nameInput.className = "hhr-share-input";
      nameInput.maxLength = 24;
      nameInput.value = gm.getTowerName();
      const applyNameBtn = document.createElement("button");
      applyNameBtn.type = "button";
      applyNameBtn.className = "hhr-mini-btn";
      applyNameBtn.textContent = t("postcard.update_btn");
      applyNameBtn.addEventListener("click", () => {
        audio.playTap();
        gm.setTowerName(nameInput.value);
        statusMsg = t("postcard.updated");
        statusIsError = false;
        render();
      });
      nameRow.append(nameInput, applyNameBtn);
      body.append(nameLbl, nameRow);

      // Live full-tower stitched Postcard preview
      const postResult = renderTowerPostcard(assets, nameInput.value);
      const cardWrap = document.createElement("div");
      cardWrap.className = "hhr-postcard-preview-wrap";
      const postImg = document.createElement("img");
      postImg.src = postResult.dataUrl;
      postImg.alt = gm.getTowerName();
      postImg.className = "hhr-postcard-img";
      postImg.dataset.postcardDims = `${postResult.width}x${postResult.height}`;
      cardWrap.appendChild(postImg);
      body.appendChild(cardWrap);

      const metaNote = document.createElement("div");
      metaNote.className = "hhr-menu-hint";
      metaNote.textContent = `${postResult.width}×${postResult.height}px PNG • ${t("postcard.snap_hint")}`;
      body.appendChild(metaNote);

      const snapBtn = document.createElement("button");
      snapBtn.type = "button";
      snapBtn.className = "hhr-mini-btn is-green hhr-share-cta";
      snapBtn.dataset.postcardExport = "true";
      snapBtn.textContent = t("postcard.export_btn");
      snapBtn.addEventListener("click", async () => {
        audio.playPerfect();
        gm.setTowerName(nameInput.value);
        const finalPost = renderTowerPostcard(assets, nameInput.value);
        const mode = await shareOrDownloadPng(
          finalPost.canvas,
          `happy-high-rise-postcard.png`,
          gm.getTowerName(),
        );
        statusMsg = t(mode === "shared" ? "photo.shared_ok" : "photo.saved_ok", {
          dims: `${finalPost.width}×${finalPost.height}`,
        });
        statusIsError = false;
        onToast?.(statusMsg);
        render();
      });
      body.appendChild(snapBtn);
    } else {
      // Tab 3: Shareable Tourist Neighbor Codes (?guest=...)
      const sendBox = document.createElement("div");
      sendBox.className = "hhr-settings-group";
      const sendTitle = document.createElement("div");
      sendTitle.className = "hhr-settings-group-label";
      sendTitle.textContent = t("tourist.send_title");
      sendBox.appendChild(sendTitle);

      if (state.neighbors.length === 0) {
        const empty = document.createElement("div");
        empty.className = "hhr-menu-hint";
        empty.textContent = t("dir.empty");
        sendBox.appendChild(empty);
      } else {
        const nSel = document.createElement("select");
        nSel.className = "hhr-share-select";
        nSel.id = "hhr-tourist-neighbor";
        nSel.name = "touristNeighbor";
        for (const n of state.neighbors) {
          const opt = document.createElement("option");
          opt.value = n.id;
          opt.textContent = `${n.name} (${n.species.replace(/_/g, " ")})`;
          opt.selected = n.id === touristNeighborId;
          nSel.appendChild(opt);
        }
        if (!state.neighbors.some((n) => n.id === touristNeighborId)) {
          touristNeighborId = state.neighbors[0].id;
        }
        nSel.addEventListener("change", () => {
          touristNeighborId = nSel.value;
          render();
        });

        const phraseInput = document.createElement("input");
        phraseInput.type = "text";
        phraseInput.id = "hhr-tourist-phrase";
        phraseInput.name = "touristPhrase";
        phraseInput.className = "hhr-share-input";
        phraseInput.maxLength = MAX_GUEST_PHRASE_LEN;
        phraseInput.placeholder = t("tourist.phrase_placeholder");
        phraseInput.value = touristPhrase;

        const targetN = gm.getNeighbor(touristNeighborId) ?? state.neighbors[0];
        const homeFloor = gm.getFloor(targetN.homeFloorIndex);
        const buildPayload = (): TouristGuestPayload => ({
          name: targetN.name,
          species: targetN.species,
          hat: targetN.hatId,
          companion: homeFloor?.companionId ?? null,
          snack: targetN.tasteProfile?.favorite ?? ALL_SNACKS[0],
          phrase: phraseInput.value.trim() || "Your tower is so cozy!",
        });

        const codeArea = document.createElement("textarea");
        codeArea.className = "hhr-share-code-box";
        codeArea.id = "hhr-tourist-code-out";
        codeArea.name = "touristCodeOut";
        codeArea.readOnly = true;
        codeArea.rows = 3;
        codeArea.value = encodeGuestCode(buildPayload());

        phraseInput.addEventListener("input", () => {
          touristPhrase = phraseInput.value;
          codeArea.value = encodeGuestCode(buildPayload());
        });

        const btnRow = document.createElement("div");
        btnRow.className = "hhr-share-inline-row";
        const copyCodeBtn = document.createElement("button");
        copyCodeBtn.type = "button";
        copyCodeBtn.className = "hhr-mini-btn is-amber";
        copyCodeBtn.dataset.copyGuestCode = "true";
        copyCodeBtn.textContent = t("tourist.copy_code");
        copyCodeBtn.addEventListener("click", async () => {
          audio.playTap();
          const code = encodeGuestCode(buildPayload());
          codeArea.value = code;
          try {
            await navigator.clipboard.writeText(code);
            statusMsg = t("tourist.copied_code");
          } catch {
            statusMsg = t("tourist.select_copy");
          }
          statusIsError = false;
          render();
        });

        const copyLinkBtn = document.createElement("button");
        copyLinkBtn.type = "button";
        copyLinkBtn.className = "hhr-mini-btn is-green";
        copyLinkBtn.dataset.copyGuestLink = "true";
        copyLinkBtn.textContent = t("tourist.copy_link");
        copyLinkBtn.addEventListener("click", async () => {
          audio.playTap();
          const link = buildGuestShareUrl(buildPayload());
          codeArea.value = link;
          try {
            await navigator.clipboard.writeText(link);
            statusMsg = t("tourist.copied_link");
          } catch {
            statusMsg = t("tourist.select_copy");
          }
          statusIsError = false;
          render();
        });
        btnRow.append(copyCodeBtn, copyLinkBtn);
        sendBox.append(nSel, phraseInput, codeArea, btnRow);
      }
      body.appendChild(sendBox);

      // Invite / Paste code box
      const recvBox = document.createElement("div");
      recvBox.className = "hhr-settings-group";
      const recvTitle = document.createElement("div");
      recvTitle.className = "hhr-settings-group-label";
      recvTitle.textContent = t("tourist.invite_title");
      const pasteInput = document.createElement("textarea");
      pasteInput.className = "hhr-share-code-box";
      pasteInput.id = "hhr-tourist-code-in";
      pasteInput.name = "touristCodeIn";
      pasteInput.rows = 2;
      pasteInput.placeholder = t("tourist.paste_placeholder");
      const inviteBtn = document.createElement("button");
      inviteBtn.type = "button";
      inviteBtn.className = "hhr-mini-btn is-green hhr-share-cta";
      inviteBtn.dataset.inviteGuestBtn = "true";
      inviteBtn.textContent = t("tourist.invite_btn");
      inviteBtn.addEventListener("click", () => {
        const guest = decodeGuestCode(pasteInput.value);
        if (!guest) {
          audio.playError();
          statusMsg = t("tourist.invalid_code");
          statusIsError = true;
          render();
          return;
        }
        audio.playPerfect();
        onSpawnTourist(guest);
        onPanToLobby?.();
        const msg = t("tourist.arrived_toast", { name: guest.name });
        onToast?.(msg);
        modalManager.pop();
      });
      recvBox.append(recvTitle, pasteInput, inviteBtn);
      body.appendChild(recvBox);
    }

    if (statusMsg) {
      const note = document.createElement("div");
      note.className = `hhr-share-status${statusIsError ? " is-error" : ""}`;
      note.textContent = statusMsg;
      body.appendChild(note);
    }

    root.appendChild(body);
  };

  render();

  modalManager.push({
    id: modalId,
    element: root,
    dismissOnBackdrop: true,
    onClose: () => {
      // Clean exit
    },
  });
}
