# **Happy High-Rise — Cloud Remote Agents Build Playbook (Mobile-First, No Laptop Required)**

This is the complete, audited, end-to-end build playbook for **Happy High-Rise** adapted for **Google Antigravity Mobile (Cloud Remote Agents)** with **Google Docs \+ Repo Sync (`docs/PLAYBOOK.md`)**—so you can build, preview, verify, commit, and deploy the entire offline mobile PWA straight from your phone with zero local machine setup.

## **How to Run This Playbook From Antigravity Mobile**

1. **First Turn (Step 1):** Connect the Google Docs plugin in Antigravity Mobile, select **Remote Agents** targeting your empty `happy-high-rise` GitHub repo, and send:  
    `Read "Happy High-Rise — Cloud Remote Agents Build Playbook" in Google Docs and execute ONLY Step 1 (including saving this playbook to docs/PLAYBOOK.md in the repo). Stop at Gate 1.`  
2. **All Subsequent Steps (Steps 2A–15):** Because Step 1 commits a local copy to `docs/PLAYBOOK.md` in your repo, every remaining step only needs a 1-line message (plus attaching the listed reference screenshots from your phone album when marked):  
    `Execute ONLY Step X from docs/PLAYBOOK.md and stop at Gate X. Do not start the next step.`  
3. **At Every Verification Gate:** Open the live preview or contact sheet right inside the Antigravity Mobile thread, check diffs in **Review Changes**, and reply:  
    `Gate X passed — commit and push to main with message "Step X passed".`  
4. **If a Step Breaks Before Commit:** Reply:  
    `Discard uncommitted changes and run git reset --hard && git clean -fd so we return to the last checkpoint.`

## **Reference Screenshots Needed (Save in One Phone Album)**

| Screenshot | What It Shows / Reference Role | Attach On Steps |
| ----- | ----- | ----- |
| **5887.png** (Tiny Death Star) | Purple "Where've You Been?!" Offline Catch-Up Modal layout | Step 10 |
| **5888.png** (Tiny Death Star) | Commercial floor cutaway, 3 stock pips, CLOSED/STOCK! header, yellow button, HUD & Action Tray | Steps 2B, 4, 7, 9A |
| **5889.png** (Tiny Death Star) | Residential floor cutaway, left elevator shaft alignment, chibi sprite scale & readability | Steps 2A, 4, 5, 6 |
| **5890.png** (Tiny Death Star) | 9-Grid Main Menu & Top Utility Bar layout | Step 9B |
| **5891.png** (Tiny Death Star) | Store Sub-Menu (promo card \+ 3-over-2 grid) layout | Step 9B |
| **Cats & Soup Mini-Room (1–2 screenshots)** | Warm cozy palette, cute chibi animal charm, furniture warmth, hats & lighting | Steps 2A, 2B, 6 |

*(No attachments needed for Steps 1, 3, 8, 10.5, 11, 12, 13A, 13B, 14, or 15.)*

## **Master Build Order**

| Phase | Steps | What You End Up With |
| ----- | ----- | ----- |
| Pre-Flight | Step 0 | Antigravity Mobile installed, empty `happy-high-rise` GitHub repo connected, Remote Agents selected, screenshots album ready |
| Phase 1 (v1.0 Core) | Steps 1, 2A, 2B, 3–8, 9A, 9B, 10, 10.5 | Playable offline-capable mobile PWA with full tower, 3-queue elevator, Neighbors, hats, shops, minigames, 3 languages (EN/ES/FR), tutorial, Photo Mode, Seek-and-Find events, Achievements, 7-day Daily Gift, VIPs, Offline Modal, and silent Dev Cheat Menu |
| Phase 2 (v1.1 Flow) | Step 11 | Real-time skybox (visible through apartment windows), rain buffs, Mayor Cat News Flash, elevator streaks, floor synergies & safe floor swapping |
| Phase 3 (v1.5 Social, Deploy & Launch Polish) | Steps 12, 13A, 13B, 14, 15, 15A, 15B | Food tastes, pocket items, compatibility, mediation, crushes, Living Rooftop, 4 sub-levels, automated deploy, playtest bugfixes, currency icons, mandatory launch tutorial, and data-driven Help/FAQ handbook |
| Phase 4 (v2.0 Expansion) | Steps 16–22 | Visual catalog registry prep, expanded wardrobe, apartment companions, themed cabs, Tower Radio, seasonal festivals, postcard/guest shareables, double-height Landmarks, and District Prestige skyline map |
| Phase 5 (v2.5 Visual Variety & Living Tower Overhaul) | Steps 23–27 | Fur swaps, ambient overlays, quota-safe Neighbor/Apartment/Shop packs, timber-brass shaft, living idles/uniforms/doors, eraser scrubbing, lighting/parallax, and UI visual polish overhaul |
| Phase 6 (v3.0 Gameplay Depth & Minigame Backlog) | Future Scoping | Interactive feed, minigame combos & medals, neighbor traits, floor star upgrades, tiered album, daily goals, extra minigames, and expanded missions |

## **Step 0: One-Time Mobile & Cloud Setup (5 Minutes, No Computer Needed)**

1. Install **Google Antigravity** from Google Play (Android 14+) or the App Store (iOS 26+), sign in with your Google Account, and enable notifications (`Needs you` and `Finished runs`).  
2. Create an empty repository named `happy-high-rise` on GitHub (via GitHub mobile app or mobile browser).  
3. In Antigravity Mobile → Plugins / Integrations, connect **GitHub**, **Google Docs**, **Chrome DevTools**, **Modern Web Guidance**, and **Firebase** (or **Google Cloud** for Step 15 deploy).  
4. Tap the top environment switcher on the Home page → select **Remote Agents** → target `happy-high-rise`.  
5. Put your 5 Tiny Death Star screenshots (`5887.png`–`5891.png`) and 1–2 Cats & Soup Mini-Room screenshots into one album on your phone.  
6. Skip all local installs—the cloud sandbox handles Node, Python (`pillow`/`numpy`), and downloads the Silkscreen pixel font automatically in Step 1.

## **Phase 1: Core v1.0 Build**

### **Step 1: Vite \+ TypeScript 216x384 Shell, Repo Playbook Sync, Cloud Font Fetch & Technical Invariants**

Mobile Attachments: None.

You are building "Happy High-Rise" inside a cloud Remote Agent sandbox, targeting a native web 2D pixel-art vertical mobile tower simulation game using Vite, TypeScript (strict mode), and raw HTML5 Canvas—blending Tiny Death Star (exact vertical cutaway layout, left elevator shaft, header stock pips, HUD, 9-grid menu, parody social feed, and VIP drops) with Cats & Soup (warm cozy palette, adorable chibi animal residents, tactile animations, hats, and mini-room decorating).

GLOBAL BRANDING & VOCABULARY LOCK (APPLY ACROSS ALL PHASES):

* Official Title: "Happy High-Rise" (short_name: "High-Rise", package slug: "happy-high-rise")  
* Residents \= "Neighbors"  
* In-Game Social Feed \= "TowerTalk"  
* Soft Currency \= "Coins" (icon: coin.png)  
* Premium Currency \= "Crystals" (icon: crystal.png)  
* Seek-and-Find Events (never use "Bounty" or "Spy" in user-facing copy): Cycle between 3 cozy Mayor Cat event themes: 1\) **Hide & Seek** ("{Name} is playing Hide & Seek! Spot them in the tower!"), 2\) **Special Delivery** ("A surprise parcel arrived for {Name}—find and tap them to hand it over!"), 3\) **TowerTalk Spotlight** ("Spot {Name} for today's Neighbor Spotlight!").  
* Floor \-1 Name (never display "Cargo Bay" in UI): Randomly assign one of **Cozy Cellar**, **Pantry Vault**, or **Craft Workshop** on sub-level creation (persisted in save state; keep asset filename `floor_cargo_bay.png` unchanged).  
* Apartment Removal (never use "Evict" in user-facing copy): Use **Move Out** (e.g., "Help {Name} move to a new town?").  
* Job Management (never use "Fire" or "Unemployed" in user-facing copy): Use **Switch Shifts** for unassigning/reassigning jobs and **On Break** for Neighbors not currently assigned to a shop.  
* Never use Star Wars terms, "Bitizens", "Holonet", "Credits", "Bux", "Bounty", "Spy", "Cargo Bay" (in UI), "Evict", "Fire", or "Unemployed" anywhere in user-facing copy.

STRICT ARCHITECTURE & TECHNICAL INVARIANTS (APPLY ACROSS ALL PHASES):

* Raw HTML5 Canvas 2D (with Math.round() integer pixel alignment on every draw call) for the tower, elevator, NPCs, minigames, and persistent HUD.  
* Lightweight vanilla HTML/CSS overlays inside #modal-root ONLY for scrollable menus and inspection dialogs. Manage all modals through a single ModalManager stack so #modal-root pointer-events, Camera pause, and AudioManager ducking never get stuck.  
* Do NOT install or use heavy game engines (no Phaser, PixiJS, Three.js) or UI frameworks (no React, Vue, Svelte). Do NOT use Blender.  
* ASSET PATH RULE: NEVER use leading-slash "/assets/..." paths anywhere in TypeScript, CSS, or HTML. Always resolve public assets via `${import.meta.env.BASE_URL}assets/...` (or relative `./assets/...` in HTML/CSS) so `base: "./"` deploys cleanly to GitHub Pages and subpath hosts.  
* EVENT CLEANUP RULE: Every EventBus subscription MUST return an unsubscribe() function; every modal MUST unsubscribe all listeners on close().  
* TOUCH CAPTURE RULE: Use setPointerCapture(e.pointerId) on active drag interactions (tower pan, Clean/Sort minigames) and compute screenToLogical() dynamically via getBoundingClientRect() on every event.  
* CLOUD SANDBOX RULE: Because I am steering this build from Antigravity Mobile with no local laptop, verify dependencies inside the cloud sandbox (Node, Python pillow/numpy) and expose a live preview URL / screenshot at the end of every step. Do NOT commit/push until I approve the gate.  
* CHROME DEVTOOLS QA RULE: At every Verification Gate, use the Chrome DevTools plugin with mobile portrait emulation (e.g., 390x844) to verify zero console errors, zero network 404s, working touch interactions, and clean `localStorage` persistence (plus PWA Manifest & Service Worker offline audit in Steps 10 and 14).  
* MODERN WEB & 2D-ONLY RULE: Follow Modern Web Guidance for mobile PointerEvents, `viewport-fit=cover`, Web Audio unlock, and PWA caching. Keep all art strictly 2D (Nano Banana \+ Pillow)—do NOT use Meshy or any 3D mesh/Blender pipeline.

Execute ONLY Step 1 right now. Do NOT build gameplay loops yet.

1. Save Local Playbook Copy: Export the complete contents of this Google Doc verbatim into `docs/PLAYBOOK.md` inside the repository so every future step (Step 2A through Step 15\) can read instructions directly from `docs/PLAYBOOK.md` without needing to re-read Google Docs.  
2. Scaffold a Vite \+ TypeScript project (vanilla-ts template, package name "happy-high-rise") in the repository root with this exact directory tree:  
    * `.gitignore`, `docs/PLAYBOOK.md`, `tools/`  
    * `public/assets/sprites/` (`ui`, `floors`, `elevator`, `animals`, `decor`, `icons`, `minigames`, `hats`)  
    * `public/assets/fonts/`  
    * `public/assets/audio/` (`bgm`, `sfx`)  
    * `src/config/ThemeConstants.ts`, `src/locales/`, `src/engine/` (`CanvasStage.ts`, `AssetLoader.ts`, `InputManager.ts`, `Camera.ts`), `src/core/`, `src/models/`, `src/systems/`, `src/entities/`, `src/floors/`, `src/minigames/`, `src/ui/ModalManager.ts`  
3. Create `.gitignore` excluding: `node_modules/`, `dist/`, `.DS_Store`, and `tools/raw_renders/`.  
4. Cloud Font & Python Setup: Download the open-source OFL Latin-Extended pixel font "Silkscreen" Regular `.ttf` (from Google Fonts' official GitHub repo `google/fonts` `ofl/silkscreen/Silkscreen-Regular.ttf`) directly into `public/assets/fonts/pixel.ttf` (verify non-zero file size). Also verify `python3 -c "import PIL, numpy"` works in the sandbox (installing `pillow` and `numpy` via pip if missing).  
5. Create `src/config/ThemeConstants.ts` exporting immutable branding, layout geometry, and palette constants:  
    * GAME_TITLE \= "Happy High-Rise", GAME_SHORT_TITLE \= "High-Rise", APP_VERSION \= "v1.0"  
    * SAVE_STORAGE_KEY \= "happy_high_rise_save_v1", SAVE_BACKUP_FILENAME \= "happy-high-rise-save.json"  
    * VIEWPORT_W \= 216, VIEWPORT_H \= 384 (strict 9:16 portrait logical resolution)  
    * SHAFT_WIDTH \= 36 (left elevator shaft column, x: 0..36)  
    * FLOOR_WIDTH \= 180 (right room column, x: 36..216, zero gap)  
    * FLOOR_HEIGHT \= 68 (12px header bar \+ 54px room interior \+ 2px floor divider slab)  
    * HEADER_HEIGHT \= 12, ROOM_HEIGHT \= 54, SLAB_HEIGHT \= 2, TOP_HUD_HEIGHT \= 20, BOTTOM_HUD_HEIGHT \= 24, NPC_FOOT_Y \= 64  
    * Palette constants: dark navy HUD (#141b2d), cyan bevel (#4da6ff), gold highlight (#f7c948), emerald button (#38b764), crimson alert/close (#d93848), purple offline modal (#6b3fa0), cozy ink outline (#1a1624), plus 6 warm floor header colors (Residential sage #5a9e6f, Food warm orange #d97736, Service slate blue #4b7bb5, Recreation teal #3b9c9c, Retail berry purple #8e5aa6, Entertainment magenta #c74b7a).  
6. Create `index.html` (`<title>Happy High-Rise</title>`, `apple-mobile-web-app-capable` meta tag, `viewport-fit=cover`), `src/style.css`, `src/engine/CanvasStage.ts`, and `src/ui/ModalManager.ts`:  
    * Render a centered `<canvas width="216" height="384">` inside a full-viewport dark container (`100dvh`, `overscroll-behavior: none`, `touch-action: none`, `user-select: none`).  
    * Scale cleanly with CSS `image-rendering: pixelated / crisp-edges` and `ctx.imageSmoothingEnabled = false` on every frame.  
    * Mount sibling `<div id="modal-root">` aligned over the scaled canvas (`pointer-events: none` by default), updating CSS variable `--ui-scale` (`renderedCanvasWidth / 216`) on resize, and supporting a `body.large-text` (+20% modal text) accessibility class.  
    * Implement `screenToLogical(clientX, clientY)` reading `canvas.getBoundingClientRect()` dynamically on every call.  
    * Implement `ModalManager.ts` (`push`, `pop`, `replace`, `closeAll`, `isOpen`) synchronizing `#modal-root` pointer-events, Camera pause, and AudioManager ducking.  
    * Load `./assets/fonts/pixel.ttf` via `@font-face`.  
7. Create minimal `src/main.ts` rendering a crisp 216x384 test grid displaying "HAPPY HIGH-RISE", 36px shaft zone, 180px floor zone, and top/bottom HUD zones.  
8. Run `npm install` and `npx tsc --noEmit`. Start the dev server, verify zero console or 404 errors, capture a screenshot of the 216x384 test grid, and expose the live preview before stopping.

Gate 1: Verify the 216x384 grid in the live preview and confirm `docs/PLAYBOOK.md` exists, then commit and push to `main`.

### **Step 2A: Shared 48-Color Pillow Pixel Unifier \+ Nano Banana Neighbors & VIPs**

Mobile Attachments: `5889.png` \+ 1 Cats & Soup screenshot.

REFERENCE IMAGE RULES (STRICT): Tiny Death Star screenshots \= SPRITE SCALE, READABILITY, AND PIXEL DENSITY ONLY. Cats & Soup screenshots \= COZY COLOR WARMTH AND ADORABLE CHIBI ANIMAL CHARM ONLY.  
Execute ONLY Step 2A right now. Do NOT use Blender.  
IMAGE GEN CHECK: Use built-in Nano Banana image generation (or the connected Gemini API image generation model if built-in image gen is unavailable in the cloud sandbox). Do NOT substitute crude Pillow geometric drawings for animals or room backgrounds; if neither image generator is reachable, pause and ask me.

1. Shared 48-Color Pillow Pixel-Art Unifier (`tools/process_pixel_assets.py`):  
    * Shared warm cozy 48-color palette (creams, honey/walnut woods, sage & frog greens, soft teal, terracotta/tangerine, berry purple, axolotl/rosy pinks, golds, denim/slate blues, crisp white, cozy ink `#1a1624`).  
    * Smart Subject Pipeline: Load RGBA PNG; if corners are opaque or have AI checkerboard/matte artifacts, run tolerance-based corner flood-fill (RGB distance \<= 32); threshold alpha (\< 128 \-\> 0), apply 1px alpha erosion on the high-res mask BEFORE downscaling to remove white halos; auto-trim via `getbbox()`; scale preserving aspect ratio into `(target_w - 2, target_h - 2)` via `Image.Resampling.BOX`; place on exact `target_w x target_h` canvas (animals 16x22px centered horizontally, feet flush on y \= 21); binary alpha; quantize to 48-color palette (`dither=NONE`); draw 1px `#1a1624` outer silhouette outline.  
    * Room Background Pipeline (180x54px): Center-crop opaque rooms to 10:3, BOX downscale to 180x54px, quantize to 48-color palette, stamp 2px dark wood/`#1a1624` floorboard trim at y \= 52..53, and support optional `window_cutout` rect (punches transparent glass alpha \= 0 inside 1px wood frame for apartments).  
    * Support CLI flags (`--only animals`, `--all`).  
2. Anchor-Chained Nano Banana Character Generation:  
    * Locked style prompt: "Cute cozy 16-bit pixel-art chibi animal character sprite, front-facing slight 3/4 angle, standing straight upright with feet flat at bottom, large rounded head \~55% of height, tiny limbs, bold crisp dark dot eyes, rosy pink cheeks, flat warm two-tone shading, clean silhouette readable at tiny 16x22 pixel game scale, isolated full-body on a pure transparent PNG background, zero drop shadow, zero ground plane, zero text."  
    * Generate anchor `tools/raw_renders/animals/cat_orange.png` FIRST, process to 16x22px, and verify silhouette & dot eyes read clearly.  
    * Reference `cat_orange.png` to generate 11 Neighbors (`shiba`, `frog_green`, `bear_brown`, `fox_red`, `penguin`, `capybara`, `rabbit_cream`, `otter`, `red_panda`, `owl`, `axolotl_pink`), 3 VIPs (`vip_big_spender`, `vip_level_mover`, `vip_celebrity`), and Mayor Portrait (`tools/raw_renders/icons/mission_portrait.png`, final 24x24px).  
3. Run `tools/process_pixel_assets.py --only animals` (plus `mission_portrait.png`), verify exact dimensions (16x22px & 24x24px), generate 4x nearest-neighbor `public/assets/sprites/_contact_sheet_2a.png`, display it in the thread, and stop for approval.

Gate 2A: Pinch-zoom `_contact_sheet_2a.png` in the thread, re-roll any muddy animal, then commit and push to `main`.

### **Step 2B: Nano Banana Rooms, Decor & Minigame Props \+ Pillow UI, Hats & 1-Bit Bitmap Font**

Mobile Attachments: `5888.png` \+ 1 Cats & Soup Mini-Room screenshot.

Execute ONLY Step 2B right now.  
STRICT PERSPECTIVE RULE: Use the attached Cats & Soup screenshots strictly for warm color palette, cozy lighting, and furniture/prop style—keep every room background 100% flat straight-on front-view orthographic like Tiny Death Star 5888.png (NEVER isometric or angled corner views).

1. Anchor-Chained Nano Banana Room Backgrounds (`tools/raw_renders/floors/` \-\> 180x54px):  
    * Locked prompt: "Flat orthographic front-view 2D pixel-art cross-section room interior for a vertical tower sim game, strictly straight-on horizontal floor and back wall (zero skewed perspective), warm cozy 16-bit pixel art style, all furniture and props tucked neatly against the back wall leaving the entire front walking lane open and clear, an unobstructed recessed wooden elevator doorway frame near the far-left wall, zero characters, zero text, zero UI."  
    * Generate anchor `floor_food.png` first, verify clear left doorway (x \= 16..34) and front walking lane, then reference it for `floor_cargo_bay`, `floor_lobby`, `floor_apt_wood`, `floor_apt_pastel`, `floor_retail`, `floor_recreation`, `floor_service`, `floor_entertainment`.  
2. Transparent Props via Nano Banana:  
    * Elevator cab: `elevator_cab.png` (30x46px)  
    * Apartment Decor: Wall (20x18px: `poster_retro`, `wall_clock`, `hanging_vines`), Floor (36x24px: `double_bed`, `tatami_futon`, `woven_rug`), Accent (16x26px: `floor_lamp`, `monstera_plant`, `record_player`).  
    * Minigames: `coffee_cup` (48x56px), `teapot` (44x32px), `dirt_smudge` (24x24px), `crate_red`, `crate_blue`, `crate_gold` (24x24px).  
    * Process with `tools/process_pixel_assets.py --all`, punching transparent window glass (alpha \= 0\) into `floor_apt_wood.png` and `floor_apt_pastel.png`.  
3. Pillow Pixel-Exact UI, Hats & 1-Bit Bitmap Font:  
    * `tools/generate_ui_assets.py`:  
        * `ui/` (16x16px 9-slices, 4px border, quantized to the cozy warm wood & cream parchment palette): `panel_hud_bar` (warm wood trim), `btn_cream_tile` (soft warm cream/linen tile with dark espresso text), `btn_green` (cozy sage-green primary button), `btn_gold_frame`, `btn_yellow_action` (honey-gold accent button), `btn_red_x` (warm terracotta-red close/cancel button), `panel_wood_parchment` (warm cream parchment interior framed by oak/walnut wood pixel border with crisp `#1a1624` outer outline, replacing the dark sci-fi purple modal panel), `speech_bubble`.  
        * `elevator/`: `shaft_segment.png` (36x68px tileable), `arrow_up.png`, `arrow_down.png` (32x32px).  
        * `floors/`: `floor_scaffolding.png` (180x54px transparent overlay).  
        * `hats/` (14x10px): `hat_chef`, `hat_beanie`, `hat_leaf`, `hat_crown`, `hat_beret`.  
        * `icons/` (12x12px unless noted): `coin`, `crystal`, `person`, `building`, `menu_x`, `alert_excl`, `stock_box`, `hammer`, `vip_crown`, `elev_arrows`, `heart_pink`, `red_x`, `stock_pip_lit`, `silhouette_filled`, `silhouette_empty`, `controller`, `keyhole`, `wrench` (unmistakable open-jaw wrench silhouette with 1px dark #1a1624 outline), `camera`, `magnifying_glass`, `raindrop`, `umbrella_tiny` (14x10px), `news_badge` (16x10px).  
    * `tools/generate_bitmap_font.py`: Bake crisp 1-bit `public/assets/fonts/pixel_font_atlas.png` \+ `pixel_font_metrics.json` from `public/assets/fonts/pixel.ttf` covering ASCII 32..126 \+ Latin-1 Extended characters for English, Spanish, and French (`ÁÉÍÓÚÜÑáéíóúüñ¿¡ÀÂÇÈÊËÎÏÔÙÛàâçèêëîïôùû`).  
4. Verify every sprite & font atlas exists with exact dimensions, generate `public/assets/sprites/_contact_sheet.png`, display it in the thread, and stop for approval.

Gate 2B: Inspect `_contact_sheet.png` (clear left doorway, transparent apartment windows, aligned floorboards), then commit and push to `main`.

### **Step 3: BigNumber, 3-Language i18n (EN/ES/FR), Lo-Fi Audio, Saves & GameManager**

Mobile Attachments: None.

Execute ONLY Step 3 right now.

1. `src/models/BigNumber.ts`: Mantissa/exponent class (`fromNumber`, `normalize`, `add`, `subtract` clamped \>= 0, `multiplyFloat`, `multiplyBig`, `compare`, `gte`, `clone`, `toJSON`, `fromJSON`, `toFormattedString()`). Formatting: `< 1,000` integer with commas; `10^3..10^12` \-\> `K, M, B, T`; `10^15+` \-\> `aa, ab, ac...` (zero `B` collision). Static formulas (`builtFloorCount` \= floors with `floorIndex >= 1`): `floorCost = 1000 * (1.15 ^ builtFloorCount)`, `constructionSeconds = Math.min(14400, Math.round(30 * Math.pow(1.18, builtFloorCount)))`.  
2. 3-Language Localization (`src/systems/I18n.ts` \+ `src/locales/en.ts`, `es.ts`, `fr.ts`): English, Spanish, French with browser auto-detection, `{placeholder}` interpolation, live `languageChanged` event, and complete core UI/status/tutorial/settings/achievements/TowerTalk strings.  
3. `src/models/GameTypes.ts`: `NeighborData` (including `hatId`), `FloorData`, `UserSettings` (`bgmVolume`, `sfxVolume`, `language`, `hapticsEnabled`, `reducedMotion`, `batterySaver30Fps`, `largeModalText`, `newsFlashEnabled`), `MissionData`, `AchievementData` (8 starter achievements), `DailyLoginState` (`lastClaimDateStr`, `streakDay`), `SeekBountyData` (internal model for Seek-and-Find events with theme enum: `hide_seek`, `special_delivery`, `spotlight`), `TowerTalkPost`.  
4. `tools/generate_audio_assets.py` & `src/systems/AudioManager.ts`: Synthesize seamless 8-bar 85 BPM lo-fi loop `bgm/lofi_85bpm.wav` (**22.05 kHz 16-bit mono**, warm Rhodes 7th chords, upright bass, muffled drums, vinyl crackle) \+ 6 SFX (`tap`, `coin`, `ding`, `perfect`, `build`, `error`). Compress to `.mp3` if `ffmpeg` exists; load via `${import.meta.env.BASE_URL}assets/audio/...` with `.wav` fallback. Resume `AudioContext` on EVERY `pointerdown` and `visibilitychange` (`visible`). Include BGM/SFX GainNodes, `setMenuDuck()`, pitch-randomized SFX, and `haptic(ms)` helper.  
5. `src/systems/SaveManager.ts`: `schemaVersion: 1`, `migrateSave(raw)`, auto-save every 15s \+ transactions \+ `visibilitychange`/`pagehide`, `exportSaveString()`, validated `importSaveString()`, `resetSave()`.  
6. `src/systems/GameManager.ts`: Singleton \+ EventBus (`on()` returns `unsubscribe`). Starter tower: 2,500 Coins, 15 Crystals, Floor \-1 (display name randomly chosen from Cozy Cellar, Pantry Vault, or Craft Workshop; uses `floor_cargo_bay.png`), Floor 0 Arrivals, Floor 1 Cozy Paw Apts (2 starter Neighbors), Floor 2 Whisker Cafe (Starter Neighbor #1 assigned to Slot 0, Tier 1 stocked; Starter Neighbor #2 On Break), `tutorialStep = 0`, 1 welcoming TowerTalk post, 1 starter Mission. Include `evictNeighbor(id)` atomic cleanup (labeled "Move Out" in UI), 50-post cap on `addTowerTalkPost()`, `getPassiveRatePerSec(): BigNumber`, `applyElevatorTimerReduction(floorIndex, 60)`, and `checkAchievements()`.  
7. Verify BigNumber edge cases (`10^15 -> 1.00aa`, `10^18 -> 1.00ab`, subtraction clamping), audio files, and `npx tsc --noEmit`. Stop for approval.

Gate 3: Verify test output passes, then commit and push to `main`.

### **Step 4: Tower Cross-Section, Bitmap Text, Asset Loader & Touch-Drag Camera**

Mobile Attachments: 5888.png \+ 5889.png.

Execute ONLY Step 4 right now.

1. `src/engine/AssetLoader.ts`: Preload all sprites via `${import.meta.env.BASE_URL}assets/sprites/...` \+ 1-bit bitmap font atlas (`pixel_font_atlas.png` \+ metrics) with golden loading bar. Provide `drawSprite`, `drawNineSlice` (seamlessly rendering cozy wood & cream parchment panels, tiles, and HUD chrome with zero slice artifacts), and `drawPixelText` (cached color tinting, high-contrast dark espresso-brown or light cream text, zero anti-aliasing blur for EN/ES/FR).  
2. `src/engine/InputManager.ts` & `src/engine/Camera.ts`: PointerEvent handler with `setPointerCapture`, \< 6px tap-vs-drag rule, strict Z-order hit-testing (Minigame \-\> HUD \-\> Elevator Controls \-\> Floating World Buttons/Bubbles/Passenger \-\> Floor Interiors), dynamic vertical scroll clamping via `getMinFloorIndex()`/`getMaxFloorIndex()`, smooth inertia, `panToFloor()`, auto-pause when `ModalManager.isOpen()`.  
3. `src/floors/FloorRenderer.ts` & `src/core/TowerView.ts`: Viewport culling (`[-68, 384 + 68]`), zero-gap floors at x \= 36, tileable 36px left Elevator Shaft, floating gold `ADD LEVEL` button opening Apartment vs Commercial (with 5-category picker for Food/Service/Recreation/Retail/Entertainment so players can plan synergies).  
4. Wire `src/main.ts` `requestAnimationFrame(dt)` loop (honoring `batterySaver30Fps`). Verify `npx tsc --noEmit`, zero console/404 errors, capture screenshot, and expose live preview.

Gate 4: Test thumb-scrolling, crisp bitmap text, and ADD LEVEL in the mobile preview. Commit and push to main.

### **Step 5: Animal Neighbors, Cosmetic Hats, 3-Slot Lobby Queue & Manual Elevator**

Mobile Attachments: `5889.png`.

Execute ONLY Step 5 right now.

1. `src/entities/ProceduralBounce.ts` & `src/entities/NPCEntity.ts`: Gentle, cozy walking cadence (subtle 1px–1.5px vertical hop synced to walking speed, \~3–4 steps/sec instead of rapid bouncing; softened under `reducedMotion`), continuous gentle idle breathing and subtle rhythmic bobbing even when completely stationary (never freezing or looking stiff), horizontal sprite flip (`flipX`) so Neighbors always face their direction of travel (never walking backwards), equipped hat rendering (`hats/<hatId>.png`) on top of heads, autonomous floor pacing (x \= 24..156), floating popups (`heart_pink`, `+Coins`, `-1 MIN!`).  
2. `src/core/ElevatorSystem.ts`: 30x46px cab at x \= 3 with animated two-panel sliding elevator doors that smoothly slide open on floor arrival and close before departure (compatible with default and v2.0 themed cabs). Passengers spawn in Lobby (15% VIP). Elevator-only move-in: newly constructed Residential floors start completely empty (0/4); whenever any Residential floor has open slots, prospective Neighbors spawn as random Lobby passengers requesting that floor and officially move in once delivered by elevator. Regular arriving passengers auto-board immediately when cab is at Lobby (no confirmation prompt needed) showing target floor `1..maxBuiltFloor`; only VIPs trigger a 2-option prompt: **Use Now** (board immediately) or **Keep in Lobby** (stored in an expanded Lobby Queue holding up to **5 VIPs max**). Authentic TDS-style elevator physics: holding Up/Down applies smooth acceleration ramp to top speed (`68 * (1.2 + 0.3 * elevatorSpeedLevel)` px/s) supporting touch and desktop shortcuts (`ArrowUp / ArrowDown / W / S`); releasing controls applies brief coasting inertia and smoothly eases/snaps cab flush with nearest floor stop. Arrival plays `playDing()` \+ `haptic(15)`, awards scaling Coins tip, calls `applyElevatorTimerReduction(floorIndex, 60)` (`-1 MIN!`), and returns cab to Floor 0 after 1.5s.  
3. **Visible Passenger Disembarkation onto Destination Floor:** When the elevator delivers a passenger to their target floor and the doors slide open, the sprite must visibly step out of the elevator doorway onto that destination floor (not vanish immediately), walking into the room to browse/visit (or move in on Residential floors with open slots) so deliveries are always clearly seen on-screen.  
4. **On-Demand Elevator Up/Down Controls (Authentic TDS UX):** Keep the blue Up/Down elevator control buttons hidden by default while browsing the tower so they never obstruct floor interiors. Reveal the blue Up/Down controls only when the player taps either the **Elevator Alert HUD/Action-Tray pop-up** or the **elevator cab itself** (when a passenger is boarded or ready to ride), and automatically hide the controls again once delivery completes or the player taps outside the controls.  
5. Verify `npx tsc --noEmit`, zero console/404 errors, test boarding/driving, capture screenshot, and expose live preview.

Gate 5: Board and drive a passenger on your phone preview, confirm bounce/tip/auto-return, then commit and push to `main`.

### **Step 6: Residential Floors, Roommate/Couple Chemistry, Hats, Floor Renaming & 3-Slot Decor**

Mobile Attachments: 5889.png \+ 1 Cats & Soup Mini-Room screenshot.

Execute ONLY Step 6 right now.

1. `src/floors/ResidentialFloor.ts`: Sage header bar with renameable name \+ 4 Neighbor silhouette icons (filled/empty indicators); expanded 4-Neighbor apartment capacity (starts empty at 0/4 upon build, filled exclusively via elevator passenger delivery); supports 0, 1, or up to 2 Couples living together inside the same apartment; 80% ROOMMATES / 20% COUPLE roll whenever an uncoupled Neighbor moves into an apartment containing uncoupled eligible roommates (skipping roll if both are already coupled or slots full); Couple floating hearts; 3 decor anchor slots (wall `(92,24)`, floor `(128,52)`, accent `(56,48)`) drawn behind walking Neighbors.  
2. `src/ui/ResidentialInspectModal.ts` (via `ModalManager`): Inline floor rename button; Tab 1 ("NEIGHBORS") listing all 4 resident slots with species+hat sprite, Dream Job, skills, Couple/Roommates badge, compact 5-Hat wardrobe picker, and concise Move Out button ("Say goodbye to {Name}?" with clean modal layout preventing text overflow or overlapping controls, invoking `GameManager.evictNeighbor(id)`); Tab 2 ("DECORATE") with all 9 decor items and live updates; Red \[X\] close button unsubscribing all listeners.  
3. Verify `npx tsc --noEmit`, test renaming/hats/decor, capture screenshot, and expose live preview.

Gate 6: Equip decor \+ hat, refresh preview to verify `localStorage` persistence, then commit and push to `main`.

### **Step 7: Commercial Floors, Scaffolding Timers, 3 Stock Tiers & Dream Jobs**

Mobile Attachments: `5888.png`.

Execute ONLY Step 7 right now.

1. `src/floors/CommercialFloor.ts`: All 5 categories with preset commercial floor names (`"WHISKER CAFE"`, `"PAW LAUNDROMAT"`, `"KOI SPA"`, `"ACORN BOOKS"`, `"NEON ARCADE"`), renameable floor names, construction scaffolding \+ countdown \+ `HURRY` button (1–5 Crystals scaling) \+ elevator `-1 MIN!`; exact Tiny Death Star header (3 stock pips on left, localized `CLOSED`/`STOCK!` on right) and yellow right-side action button (`alert_excl.png` / `stock_box.png`); ambient customers buying stock when stocked; 3 worker slots unlocking Tiers 1–3; Dream Job 3.0x bonus (+2 Crystals first assignment); Couple 1.25x synergy.  
2. `src/ui/CommercialInspectModal.ts` (via `ModalManager`): Inline rename, 3 worker slots with Switch Shifts / On Break picker highlighting skill/Dream Job/Couple matches, 3 stock tier cards with RESTOCK button, Floor Manager (15 Crystals) & AUTO-STOCK toggle (free with Level-10 worker).  
3. Verify `npx tsc --noEmit`, test worker assignment & CLOSED/STOCK! states, capture screenshot, and expose live preview.

Gate 7: Build a Commercial floor, test scaffolding \+ `-1 MIN!` \+ hiring, then commit and push to `main`.

### **Step 8: Tactile Restocking Minigames & Auto-Stock**

Mobile Attachments: None.

Execute ONLY Step 8 right now. All minigames take top Z-order, pause camera & active-tier Auto-Stock, duck BGM, and auto-close after 1.0s result banner.

1. `src/minigames/PourMinigame.ts` (Food & Entertainment): Rising coffee fill inside `coffee_cup.png`, tilted `teapot.png`, dashed gold target line, rising pitch audio, supports `Spacebar` alongside `pointerdown` for desktop convenience, 100% overflow guard (`OVERFLOW! 1.0x`), \+/- 5px precision (`PERFECT POUR! 2.0x VALUE!`).  
2. `src/minigames/CleanMinigame.ts` (Service & Recreation): 5 `dirt_smudge.png` on 4.0s timer, `setPointerCapture` \+ line-segment-to-circle distance (radius 18px) so fast mobile swipes never skip; clear all \-\> `SPARKLING CLEAN! 1.5x + 1 CRYSTAL!`.  
3. `src/minigames/SortMinigame.ts` (Retail): 3 colored crates (`red`, `blue`, `gold`) to matching shelves on 4.0s timer, `setPointerCapture`, wrong-shelf snap-back with `playError()`, all 3 \-\> `SUPER STOCK! 2.0x VALUE!`.  
4. Wire CommercialFloor yellow \[Box\] button, modal RESTOCK button, and 10s Auto-Stock loop (skipping active minigame tier).  
5. Verify `npx tsc --noEmit`, complete a minigame cleanly, capture screenshot, and expose live preview.

Gate 8: Play-test Pour, Clean, and Sort on your phone preview, then commit and push to `main`.

### **Step 9A: 1:1 Canvas HUD, 5-Button Action Tray, VIP Powers, Seek-and-Find Bounties, Photo Mode & Tutorial**

Mobile Attachments: 5888.png.

Execute ONLY Step 9A right now.

1. `src/ui/HUDRenderer.ts`: Top bar (Population, `camera.png` Photo Mode button, Floor Count; double-tap pans to Arrivals), Upper-left Mayor Cat Mission Portrait, Bottom bar (Coins \+ `[+]`, Crystals \+ `[+]`, green `MENU`), Dynamic 5-button Action Tray at y \= 334 (VIP, CLOSED alert, Construction, Restock, Elevator). Photo Mode hides HUD/buttons for 1 tap and exports a 4x PNG (`happy-high-rise-photo.png`).  
2. Wire VIP Powers in `ElevatorSystem.ts`: Big Spender (100% buyout of highest stocked tier), Level Mover (delivering to any built Residential or Commercial floor opens a free Move Level picker allowing the player to relocate/swap that floor to any target position in the tower for 0 Crystals, playing celebratory particles/SFX upon completion and consuming the VIP; delivering to a non-movable floor like Lobby or Sub-Levels displays a clear hint toast without consuming the VIP), Celebrity (converts one worker's Dream Job to that floor \+2 Crystals).  
3. Seek-and-Find Events: Every 3–5 min (when \>= 3 Neighbors), Mayor Cat offers a Seek-and-Find event cycling through Hide & Seek, Special Delivery, or TowerTalk Spotlight for \+1 Crystal (`magnifying_glass.png` badge); toast and banner popups disable single-line ellipsis truncation, using clean multi-line wrapping and 5–6s display duration so full prompts are always readable; tapping the target Neighbor on their floor awards \+1 Crystal.  
4. `src/ui/TutorialOverlay.ts`: Non-intrusive 3-step Mayor Cat banner for new saves (board passenger \-\> assign/restock \-\> ADD LEVEL) with instant SKIP button.  
5. Verify `npx tsc --noEmit`, test HUD, Photo Mode, and VIP drop, capture screenshot, and expose live preview.

Gate 9A: Test HUD, Action Tray, Photo Mode, tutorial, and VIP delivery. Commit and push to `main`.

### **Step 9B: 9-Grid Main Menu, Store Sub-Menu, TowerTalk, Achievements, Daily Gift & Settings**

Mobile Attachments: `5890.png` \+ `5891.png`.

Execute ONLY Step 9B right now (fully localized EN/ES/FR via I18n, managed by `ModalManager`).

1. `src/ui/MainMenuGrid.ts`: Styled in the cozy warm wood & cream parchment theme (warm parchment background framed by oak/walnut wood border and #1a1624 outline). Persistent Top Utility Bar (Population, Floor Count, `controller.png` Achievements with real Crystal claims, `keyhole.png` Quick-Jump, `wrench.png` Settings rendered inside the menu pane so Top Utility Bar stays visible: Language EN/ES/FR switcher, BGM/SFX sliders, Haptics, Reduced Motion, Battery Saver 30 FPS, Large Modal Text, Manual Save, JSON Export/Import, 2-step Normal Reset Save, Credits & About, temporary `Test Offline +2h` button). Center 3x3 grid featuring soft warm cream/linen or honey-gold pixel tiles with dark espresso-brown text for high readability: Neighbors, Levels, Album, Store (honey-gold accent tile), Connect (records), Inventory, Get Crystals (7-day Daily Login Gift with local `YYYY-MM-DD` reset), TowerTalk (50-post cap \+ red unread badge), Missions. Bottom bar \+ warm terracotta-red close button \[X\].  
2. `src/ui/StoreSubMenu.ts`: Exact `5891.png` layout re-themed to warm wood & cream parchment (honey-gold/cream promo card \+ 3-over-2 grid with warm wood frame: Elevators, Exchange, Neighbors (3 Crystals), Levels (5 Crystals), VIPs (4 Crystals)).  
3. Verify `npx tsc --noEmit`, test EN/ES/FR live switching, MENU, Store, Achievements, Settings, and TowerTalk, capture screenshots, and expose live preview.

Gate 9B: Test all 9 tiles, language switch, Daily Gift, Achievements, and Store in mobile preview (`390×844`). Verify menu reliability across 10 consecutive open/select/close cycles with zero missed taps, zero flicker, and zero stray border/slice pixels. Commit and push to `main`.

### **Step 10: Offline Modal, Installable Mobile PWA & Final v1.0 QA Audit**

Mobile Attachments: `5887.png`.

Execute ONLY Step 10 right now.

1. `src/ui/OfflineModal.ts` (`5887.png`): Clamp `elapsedSec >= 0`; advance construction timers by full elapsed time; clamp passive Coin time to 8h (auto-managed/Level-10 shops earn full window; non-auto-managed shops cap at remaining stock value and deplete stock). Purple speech bubble "Where've You Been?!" above Mayor Cat throne with body copy "Behold! While you were away, Happy High-Rise earned... \[coin.png\] \[Formatted BigNumber\] Coins" (localized cleanly in ES/FR) \+ green CONTINUE button.  
2. PWA Config: `vite-plugin-pwa` with `manifest.webmanifest` (no leading slashes on icon paths), 192x192 & 512x512 icons from `mission_portrait.png`, `<link rel="apple-touch-icon">` in `index.html`, `workbox.globPatterns: ["**/*.{js,css,html,ico,png,svg,ttf,woff2,mp3,wav,json}"]`, and `vite.config.ts` `base: "./"`.  
3. Final v1.0 QA Audit: Zero Star Wars/forbidden terms, zero leading-slash `"/assets/` paths, no heavy frameworks, `#modal-root` click-through \+ EventBus unsubscribe verified, `Math.round()` \+ `drawPixelText()`, subtle 2px camera shake (respects `reducedMotion`). Run `npx tsc --noEmit` \+ `npm run build` \+ `npm run preview`, test Offline Modal, capture screenshots, and expose live preview.

Gate 10: Test Offline Modal, confirm zero console errors, commit and push to `main` (`"v1.0: Happy High-Rise complete"`).

### **Step 10.5: Hidden Developer Cheat Menu (Option 2 Touch Combo)**

Mobile Attachments: None.

Execute ONLY Step 10.5 right now.

1. `src/ui/DevComboTracker.ts` inside Settings/MainMenuGrid (zero visible hints): Mayor Cat portrait in Settings header (tap 3x, \<= 2s apart) \-\> Floor Count in persistent Top Utility Bar (tap 2x within 2.5s) \-\> press & hold `APP_VERSION` footer label for 2.0s (with full mobile touch/selection guards and silent reset on stray tap/cancel/leave/close). Also allow the Backquote (\`) key strictly inside `if (import.meta.env.DEV)`.  
2. Move `Test Offline +2h` out of public Settings into `DevCheatModal.ts`.  
3. `src/ui/DevCheatModal.ts` (memory-only unlock): Economy (`+100K Coins`, `Coins x1,000`, `+100 Crystals`), Tower (`Finish All Construction`, `Restock All Shops 2.0x`, `Max Elevator Speed`, `Unlock All Decor & Hats`), Arrivals (`Summon Neighbor`, `Spawn Big Spender/Level Mover/Celebrity`, `Trigger Seek-and-Find Event`), Offline/Save (`Simulate Offline +2h/+8h`, 2-tap `Hard Reset Save`), conditional v1.1/v1.5 hooks only when present.  
4. Verify `npx tsc --noEmit`, `npm run build`, test touch combo, capture screenshot, and expose live preview.

Gate 10.5: Test the touch combo directly on your phone screen in the live preview, test `Coins x1,000`, then commit and push to `main`.

## **Phase 2: v1.1 Atmosphere & Flow Update**

### **Step 11: Real-Time Skybox, Weather Buffs, News Flash, Elevator Streaks & Floor Synergies**

Mobile Attachments: None.

Execute ONLY Step 11 right now. Update `APP_VERSION` to `"v1.1"`, `schemaVersion` to `2` (backwards-compatible with v1.0 saves), localized EN/ES/FR.

1. `src/systems/SkyWeatherSystem.ts`: Local-clock pixel sky gradient behind tower AND visible through transparent apartment windows (Sunrise/Day/Golden Hour/Night with twinkling stars); 10–15 min weather cycle (Clear 65%, Cozy Rain 25%, Light Snow 10%); Cozy Rain draws rain streaks, `umbrella_tiny.png` over waiting passengers, `raindrop.png` in Top HUD, and `+20% COZY RUSH` on Food floors. Wire `Cycle Sky / Weather` into `DevCheatModal`.  
2. `src/ui/NewsFlashModal.ts`: Quick skippable Mayor Cat news broadcast (`news_badge.png`) on milestones or \~8 min play (never interrupts minigames/modals/elevator; respects `newsFlashEnabled`), 15+ localized mad-libs headlines using live Neighbor/floor names. Wire `Trigger News Flash` into `DevCheatModal`.  
3. Elevator Combo Streaks (`ElevatorSystem.ts`): Consecutive non-overshoot deliveries within a 30s window (starting once next passenger is waiting in the 3-slot queue); 3+ streak ("HOT STREAK!") adds gold sparkles, \+15% speed, streak badge, and 2x VIP spawn chance.  
4. `src/systems/SynergySystem.ts` \+ Levels `SWAP FLOORS`: Adjacent floor synergies (Food+Entertainment \+15% sales, Recreation+Residential \+10% stock value, Retail+Food \+10% sales, Service+Residential \+15% tips) with glowing slab link pips and modal badges. `SWAP FLOORS` atomically updates `floorIndex`, all affected `homeFloorIndex`/`workFloorIndex`, recalculates synergies, and disables during active elevator rides.  
5. Verify `npx tsc --noEmit` \+ `npm run build`, test skybox through windows, swapping, and News Flash, capture screenshot, and expose live preview.

Gate 11: Verify all v1.1 features in the mobile preview, then commit and push to `main` (`"v1.1 passed: Weather, News, Streaks, Synergies"`).

## **Phase 3: v1.5 Social & World Expansion ("The Tomodachi Patch")**

### **Step 12: Nano Banana & Pillow v1.5 Asset Pack**

Mobile Attachments: None.

Execute ONLY Step 12 right now using our 48-color Pillow pipeline.

1. Nano Banana World Assets: `rooftop_terrace.png` (180x54px, transparent upper sky so live skybox shows through!), 4 transparent rooftop props (`roof_lights` 160x20, `roof_telescope` 20x24, `roof_koi_fountain` 34x22, `roof_greenhouse` 44x32), and 4 underground sub-level backgrounds (180x54px with 2px floorboard trim: `sub_subway`, `sub_hotspring`, `sub_jazz`, `sub_vault`).  
2. Extend and run `tools/process_pixel_assets.py` for `rooftop/` and `sublevels/`.  
3. `tools/generate_v15_ui.py` \-\> `public/assets/sprites/social/`: Problem Bubbles (`bubble_orange`, `bubble_blue`, `bubble_pink`, 12x12), Pocket Items (`item_skateboard`, `item_comic`, `item_harmonica`, `item_handheld`, `item_sketchbook`, 10x10), Snacks (`snack_latte`, `snack_ramen`, `snack_donut`, `snack_matcha`, `snack_berry_tart`, 12x12).  
4. Update `AssetLoader.ts`, generate `public/assets/sprites/_contact_sheet_v15.png`, verify transparent rooftop sky, display in thread, and stop.

Gate 12: Inspect `_contact_sheet_v15.png`, then commit and push to `main`.

### **Step 13A: Food Tastes, Pocket Items & Compatibility Tester**

Mobile Attachments: None.

Execute ONLY Step 13A right now (`schemaVersion: 3`, backwards-compatible migration, localized EN/ES/FR).

1. Extend `NeighborData` with `personality`, `tasteProfile` (partition all 5 snacks without overlap: 1 favorite, 2 likes, 1 dislike, 1 worst), `happinessLevel`/`happinessXp`, `pocketItems`, `activeProblem`, `harmonyBoostUntilMs`.  
2. `src/systems/SocialSystem.ts`: Buy snacks from Food floors and feed Neighbors; All-Time Favorite triggers 2s rainbow celebration \+ \+2 Happiness \+ permanent \+5% work profit \+ TowerTalk post; Like gives XP; Dislike/Worst gives funny wobble \+ quote (zero penalty).  
3. Pocket Items (`NPCEntity.ts`): Gift at Happiness Level 3/6/10 or Dream Job; Neighbors periodically pull them out during idle pauses with custom squash-and-stretch animations.  
4. `src/ui/CompatibilityModal.ts`: Deterministic 1–100% compatibility score for any two Neighbors with sprites+hats and localized forecast blurb.  
5. Verify `npx tsc --noEmit`, save migration, snack feeding, pocket item, and Compatibility Tester, capture screenshot, and expose live preview.

Gate 13A: Test snacks, pocket items, and Compatibility Tester in mobile preview, then commit and push to `main`.

### **Step 13B: Pure-Reward Apartment Problem Bubbles (Requests, Zero-Penalty Mediation & Crushes)**

Mobile Attachments: None.

Execute ONLY Step 13B right now (NO naptime dreams, ZERO penalties when bubbles are ignored, localized EN/ES/FR).

1. Spawn floating 12x12 bobbing Problem Bubbles above Residential headers every 60–120s (max 2 active) with an optional compact social bubble alert button in the Action Tray (tapping pans straight to active Problem Bubbles):  
    * Orange ("REQUEST"): Snack/vibe request \-\> Coins \+ XP \+ 35% chance for \+1 Crystal.  
    * Blue ("FRIENDLY MEDIATION" — ZERO PENALTY): 2-choice cozy roommate patch-up \-\> 5-min HARMONY BOOST (+20% sales/stock value at both workplaces) \+ 1 Crystal \+ XP \+ TowerTalk post.  
    * Pink ("TOWER-WIDE CRUSH"): Coach confession (Sweet/Goofy/Bold, odds boosted by Compatibility) \-\> forms Couple \+ News Flash \+ TowerTalk \+ one-tap "Move In Together" (moves into an open slot in the 4-roommate apartment OR swaps with a single roommate, supporting up to 2 Couples per apartment and skipping Step 6's 80/20 roll).  
2. Ensure `evictNeighbor(id)` clears bubbles referencing the evicted Neighbor. Wire `Spawn Problem Bubble (Orange/Blue/Pink)` into `DevCheatModal`.  
3. Verify `npx tsc --noEmit`, test Blue mediation and Pink crush, capture screenshot, and expose live preview.

Gate 13B: Test Blue mediation & Pink crush in mobile preview, then commit and push to `main`.

### **Step 14: Living Rooftop Terrace, Downward Sub-Levels & Final v1.5 QA**

Mobile Attachments: None.

Execute ONLY Step 14 right now (`APP_VERSION = "v1.5"`, localized EN/ES/FR).

1. Living Rooftop Terrace (`RooftopView.ts` \+ `RooftopModal.ts`): Permanently mounted above `getMaxFloorIndex()` (shifts up on ADD LEVEL) with live `SkyWeatherSystem` behind transparent sky; off-duty Neighbors/Couples stroll & use pocket items; 4 Crystal-unlockable props (String Lights 10C \+5% night Coins, Brass Telescope 15C \+10% VIP rate, Koi Fountain 20C \+15% Happiness XP, Rooftop Greenhouse 25C \+10% Food stock capacity).  
2. Downward Sub-Levels (`SubLevelSystem.ts`): `EXCAVATE SUB-LEVEL` below `getMinFloorIndex()` unlocking Floor \-2 Subway Platform (every 3 min sends Rush Hour wave of 3 high-tipping passengers to Lobby Queue), Floor \-3 Geothermal Hot Spring (+10% tower morale Coins \+ periodic Harmony Boost), Floor \-4 Underground Jazz Cellar (+25% Golden Hour/Night sales \+ music notes), Floor \-5 Lost & Found Vault (daily `YYYY-MM-DD` cache: 3–5 Crystals, unowned Pocket Item, Hat, or Decor, falling back to 5 Crystals if all owned). Extend Elevator Shaft downward, keep Camera clamp synced, update Keyhole quick-jumps to Rooftop/Arrivals/Sub-Levels.  
3. Persistence, PWA precache (`rooftop/`, `sublevels/`, `social/`, `hats/`), `npx tsc --noEmit`, `npm run build`, `npm run preview`, capture Rooftop & Sub-Levels screenshots, and expose live preview.

Gate 14: Verify Rooftop shift, Sub-Levels, and Keyhole jumps in mobile preview, then commit and push to `main` (`"v1.5: Happy High-Rise Social & World Expansion complete"`).

## **Step 15: Zero-Laptop Mobile Deployment & Home Screen Install**

* **Option A (Free Automated GitHub Pages CI/CD):** Tell your Cloud Remote Agent:  
    `Execute Step 15: Create .github/workflows/deploy-pages.yml using official GitHub Pages actions to build dist/ and deploy on every push to main, verify vite.config.ts has base: "./", commit and push, and give me my live URL.`  
    Then in GitHub mobile → repo **Settings → Pages** → set Source to **GitHub Actions**.  
* **Option B (Google Cloud: Antigravity Apps Plugin):** Tell your Cloud Remote Agent:  
    `Deploy the production dist/ build of Happy High-Rise using Google Cloud: Antigravity Apps and return the live HTTPS URL.`  
* **Option C (Firebase Hosting — Fast Static PWA Deploy):** With the **Firebase** plugin connected, tell your Cloud Remote Agent:  
    `Execute Step 15 (Firebase Hosting): Initialize Firebase Hosting pointing public to dist/ (with clean PWA cache headers for manifest and service worker), run npm run build, deploy via Firebase Hosting, and return my live HTTPS URL.`  
* **Install on Phone:** Open your live HTTPS URL in **Chrome (Android)** → menu → **Install app**, or **Safari (iOS)** → **Share** → **Add to Home Screen**.

### **Step 15A — v1.5.1 Mandatory Launch Tutorial & Data-Driven Help/FAQ Handbook**

Mobile Attachments: None.

Execute ONLY Step 15A right now (localized EN/ES/FR via I18n, managed by `ModalManager`).

4. **Fresh Tower State & Mandatory First-Launch Guided Tutorial (Launch Ready):** On a brand-new save, the tower initializes with only Floor 0 Arrivals / Lobby and Floor \-1 (no pre-built Residential floor; verify starting Coins cover building Floor 2 immediately). Make the first-launch interactive tutorial **mandatory** on fresh saves by removing the "Skip Tutorial" button (using dim backdrop \+ highlight cutout) so all new players cleanly complete the 6-step spotlighted tour: *1. Build Your First Residential Floor → 2. Ride the Elevator & Move In Your First Neighbor → 3. Build & Staff Your First Shop → 4. Stock an Item → 5. Try a Sub-Level or VIP → 6. Open Menu & Help Guide*. Existing saves with `tutorialCompleted: true` remain unaffected; provide a "Complete/Reset Tutorial" toggle inside the hidden `DevCheatModal` for testing; and keep a **"Replay Tutorial"** button at the top of the Help modal (which can be dismissed or exited anytime during replay).  
5. **Menu Entry Point (Preserving the 3×3 Grid):** Add a cozy `?` **Help & Guide** button in the top header bar of the 9-Grid Main Menu (and a matching link inside Settings) so the 3×3 tile layout stays intact.  
6. **Data-Driven Collapsible FAQ Modal (`src/data/helpCatalog.ts`, EN/ES/FR):** Style in the cozy warm wood & cream parchment theme using collapsible accordion sections backed by a clean data array (`{ id, category, titleKey, bodyKey }`) covering all v1.0 mechanics: 1\) *Elevator & Movement* (auto-boarding, tapping cab/alert for Up/Down, smooth coasting & floor leveling), 2\) *Apartments, Roommates & Couples* (4-roommate cap, elevator move-ins, Happiness, Food Tastes, Crushes & up to 2 Couples), 3\) *Shops & Dream Jobs* (5 categories, stocking, Dream Job bonuses, Switch Shifts / On Break), 4\) *VIPs & 5-Slot Lobby Queue* (Use Now vs. Keep in Lobby, Big Spender, Celebrity, Level Mover free relocation), 5\) *Sub-Levels, Minigames & Mayor Cat* (Cozy Cellar/Pantry Vault/Craft Workshop, 3 minigames, Hide & Seek / Special Delivery / Spotlight), 6\) *Rooftop, Hats, Photo Mode & Saves* (offline earnings, local auto-save, Reset Save).

**Gate 15A:** Verify a fresh-save start (Lobby only, no pre-built residential floor), the mandatory 6-step spotlight tutorial starting from building Floor 2 through Menu/Help (with no Skip button on first launch), tutorial replayability from the Help modal, DevCheatModal tutorial reset/complete controls, and all collapsible FAQ accordions across EN/ES/FR in Chrome DevTools (`390×844` mobile viewport) with zero text overflow or console errors. Run strict `npx tsc --noEmit` and `npm run build`, commit, push to `main`, and redeploy (`v1.5.1`).

### **Step 15B — v1.5.2 Playtest Bugfixes, Currency Icons & Naming Polish (Quota-Light)**

Mobile Attachments: None.

Execute ONLY Step 15B right now (quota-light code polish pass, localized EN/ES/FR via I18n, managed by `ModalManager`).

7. **Icons:** Replace the Settings icon with a clear pixel **cog/gear** (`12×12px`), and replace `keyhole.png` with an icon that clearly matches the button's actual feature (Quick-Jump / Floor Directory).  
8. **Currency Display & Store Cleanup:** Replace ambiguous `"c"` suffixes (which also read like .0) with inline pixel **Coin** and **Crystal** icons \+ whole integer numbers (`Math.floor` / `toLocaleString`, zero decimals) across the Store, Roof upgrades, Treats, and all modals. Remove the redundant "Finish Construction (5 Crystals)" item from the Store since players can hurry construction directly on the floor. Make the HUD Crystal `+` button open the **Daily Login Gift / Get Crystals** modal.  
9. **Menu & Naming Polish:** Rename `"Connect"` to **"Stats"**, rename `"TowerTalk"` to a cozier name (e.g., **"Neighbor Notes"** or **"Lobby Board"**), replace `"COMPAT"` on the Compatibility Tester button with a clearer label/icon (e.g., heart-sparkle \+ **"Match"** / **"Compatibility"**), and replace `"Panned to a neighbor on floor X"` with natural copy describing the event (e.g., **"{Name} is on Floor X!"** / **"Check Floor X!"**).  
10. **Bugfixes & Feel:** Preload `mission_portrait.png` at boot so Mayor Cat never pops in late on first menu open; fix slight floor jitter while riding the elevator by rounding camera `scrollY` once per frame before drawing floors and elevator; only spawn Couple heart particles when both members of a Couple are actually present on that floor; improve Up/Down elevator button responsiveness (`pointerdown`, zero click delay) and set the Elevator Streak reset timer to a natural idle timeout (\~45–60s of inactivity between rides, paused while riding).  
11. **Tappable Neighbor Sprites & Top-Left HUD Resident Directory:** When tapping inside a floor, hit-test active Neighbor sprites first (with a comfortable mobile hitbox, while keeping active Mayor Cat Seek-and-Find target taps at top priority) to open that Neighbor's Profile/Info Card directly (name, species, Happiness, Dream Job, current job, apartment, Couple status, Hat, and quick actions). Make the top-left HUD Neighbor counter tappable, opening a scrollable, cozy wood-and-parchment **All Neighbors Directory** listing every resident (sprite thumbnail, name, job / "On Break", Dream Job badge, Happiness, apartment floor) with filter chips (*All / On Break / Dream Job*) where tapping any row opens their Profile Card or pans to their floor.  
12. **Help Handbook Sync:** Also update **`src/data/helpCatalog.ts`** (EN/ES/FR) so the renamed "Stats", renamed social feed, updated icons, and updated Store/Crystal \+ behavior stay 100% in sync with the Help & FAQ modal built in Step 15A.

**Gate 15B:** Verify cog/gear icon, Quick-Jump icon, integer currency displays with inline icons, "Stats" / "Neighbor Notes" renames, tap-to-inspect Neighbor sprites, top-left Neighbor Directory, preloaded portrait, and jitter-free elevator ride in Chrome DevTools (`390×844` mobile viewport). Run strict `npx tsc --noEmit` and `npm run build`, commit, push to `main`, redeploy, and tag `v1.5.2` (Launch Ready).

## **Phase 4: v2.0 Expansion Roadmap (Steps 16–22)**

### **v2.0 Pre-Flight & Release Strategy**

* Finish Steps 1–15 cleanly, deploy v1.0, and create a git tag `v1.0.0` on `main`.  
* Before starting Step 16, sync the updated Google Doc into `docs/PLAYBOOK.md` and create a `v2.0` branch (or run gated commits on `main`).  
* Add a non-destructive `schemaVersion: 3 -> 4` migration helper in `SaveManager` so existing v1.0/v1.1/v1.5 saves (versions 1..3) upgrade automatically with zero lost Coins, Crystals, floors, or Neighbors.  
* Run v2.0 in modular, gated steps (Steps 16–22), keeping low-risk customization/audio/social features first and structural floor-height \+ Prestige systems last.

### **Step 16 — v2.0 Asset Pack, Expanded Wardrobe & Apartment Companions**

* **Centralized Visual Registry & variantId Prep (`src/data/visualCatalog.ts`):** Refactor floor, prop, and species asset lookups into a centralized visual catalog early so Steps 17, 20, 21, and Phase 5 art packs plug straight into `VISUAL_CATALOG` and `SPECIES_CATALOG` with zero throwaway refactors. Persist `variantId` on floors (defaulting existing floors to index `0` for seamless backward compatibility).  
* **Expanded Universal Hat & Accessory Wardrobe (14×10px, extending v1.0's 5 hats):** Add 5 new Pillow pixel-exact overlays in `tools/generate_ui_assets.py` anchored to the existing Neighbor head-top offset (automatically compatible with all 12 Neighbor species): `hat_frog_hood.png`, `hat_flower_crown.png`, `acc_round_glasses.png`, `hat_cat_ears.png`, and `hat_sprout.png`. Wire unlocks to Neighbor Happiness milestones and Album completions.  
* **Tiny Apartment Companions (8×8px Pillow Critters):** Generate 4 two-frame pixel-exact 8×8px companions (`pet_duckling.png`, `pet_tabby_kitten.png`, `pet_tortoise.png`, `pet_paper_lantern.png`). Add a 4th companion slot per Apartment (or award to Couples); companions trail behind their assigned Neighbor at 0.5× walk speed and periodically hop with a stray Coin (+5–15 Coins) or rare \+1 Crystal sparkle pickup.  
* **Themed Elevator Cabs (30×46px):** Create 3 unlockable Store cabs (`cab_glass_scenic.png` with transparent `alpha = 0` glass panes, `cab_gold_artdeco.png`, and `cab_wooden_vintage.png`) quantized to the shared 48-color palette.  
* **Gate 16:** Generate `_contact_sheet_v2.png`, inspect 1×/4× readability and transparency, commit and push.

### **Step 17 — Multi-Station "Tower Radio" & Automated Local-Clock Seasonal Festivals**

* **Tower Radio (4 Procedural Stations):** Extend `tools/generate_audio_assets.py` to generate 4 seamless background loops: Rainy Rhodes (85 BPM), Sunny Cafe Bossa, Midnight Jazz Cellar, and Chiptune Arcade. Add a station picker in Settings and allow tapping any equipped `record_player` prop in an apartment to cycle stations with a floating music-note toast.  
* **Automated Local-Clock Seasonal Festivals:** Hook `SkyWeatherSystem` to the browser's local clock (`new Date()`) with zero server calls (plus a hidden Settings preview toggle for QA):  
    * **Spring Blossoms (Mar–May):** Drifting pink cherry petals in the skybox \+ 2–3 seasonal decor items (`sakura_bonsai`, `petal_garland`) \+ themed TowerTalk posts.  
    * **Summer Night Market (Jun–Aug):** Pixel fireworks bursts at night \+ seasonal decor (`paper_lantern_string`, `shaved_ice_stand`) \+ themed TowerTalk posts.  
    * **Autumn Harvest (Sep–Nov):** Drifting amber/crimson leaves \+ seasonal decor (`pumpkin_stack`, `harvest_wreath`) \+ themed TowerTalk posts.  
    * **Winter Cocoa Gala (Dec–Feb):** Gentle falling snow \+ seasonal decor (`mini_pine_tree`, `cocoa_mug_display`) \+ themed TowerTalk posts.  
* **Gate 17:** Verify all 4 radio loops transition cleanly without audio clicks and verify all 4 seasonal skybox/decor presets via Chrome DevTools. Commit and push.

### **Step 18 — Zero-Server Web Social & Shareables (Postcard Exporter, Tourist Codes, Photo Booth)**

* **Full-Tower Postcard Exporter ("Snap Tower"):** Add a button that stitches the entire Happy High-Rise vertically onto an offscreen Canvas PNG—from the deepest Sub-Level up through the Rooftop Terrace—framed in a vintage pixel postcard border stamped with Tower Name, Floor Count, Couple Count, District Name, and Skyline Date, ready to save or share via Web Share API.  
* **Shareable "Tourist Neighbor" Codes (?guest=...):** Encode a favorite Neighbor (name, species, hat, companion, favorite snack, custom catchphrase) into a compact Base64URL copy-paste code and `?guest=<payload>` URL query parameter (strictly length-capped and validated against allowed enum IDs to prevent malformed input). When a friend opens the link or pastes the code in Arrivals, the Neighbor rides their elevator as a visiting Tourist VIP, awards a Souvenir Stamp in their Album, and posts a custom TowerTalk review.  
* **Neighbor Photo Booth (Upgrading v1.0 Photo Mode):** Let players pick up to 4 Neighbors, place them onto any unlocked floor or the Rooftop Terrace, select pixel emotion overlays (`sparkle`, `blush`, `music_notes`, `sleepy`), and export a crisp 4× nearest-neighbor PNG.  
* **Gate 18:** Verify Postcard PNG stitching, round-trip `?guest=` URL parsing/sanitization, and 4× Photo Booth export in Chrome DevTools. Commit and push.

### **Step 19 — Forgetful Elevator Passengers & Themed Cab Gameplay**

* **Themed Cab Store & Glass Scenic Lift Rendering:** Wire `cab_glass_scenic`, `cab_gold_artdeco`, and `cab_wooden_vintage` into the Store (purchasable with Crystals). When the Glass Scenic Lift is equipped, render live `SkyWeatherSystem` sky, clouds, rain, and seasonal particles directly behind the elevator shaft rails inside the cab window area.  
* **Forgetful Elevator Passengers:** Occasionally spawn a Lobby passenger whose speech bubble shows a riddle icon/clue instead of a floor number (e.g., "Take me wherever the espresso smells best!" \-\> Food floor, or "I'm looking for my roommate Fox!" \-\> apartment housing `fox_red`, fully localized in EN/ES/FR). Delivering them to any matching floor pays 3× Coin tips and \+1 Crystal; dropping them at a non-matching floor shows a gentle hint without penalty.  
* **Elevator Upgrade Visuals & Boost Effects:** Make each elevator speed upgrade visually distinct with upgraded cab trim/glow, plus subtle speed-line and sparkle boost trails trailing behind the cab at higher speed tiers.  
* **Gate 19:** Verify Glass Scenic Lift transparency over live weather and test Forgetful Passenger riddle resolution in Chrome DevTools. Commit and push.

### **Step 20 — Double-Height Landmark Floors (180×136px)**

* **Variable-Height Floor Architecture (heightUnits: 1 | 2):** Refactor tower vertical positioning, camera bounds, elevator stop coordinates, and pointer hit-testing to compute cumulative Y offsets from each floor's `heightUnits` (`1` \= `68px` standard floor; `2` \= `136px` double-height Landmark spanning two shaft segments). Default all existing v1.0 floors to `heightUnits: 1` for backward compatibility.  
* **3 Unlockable Landmark Centerpieces (180×122px flat front-view orthographic room art \+ 14px gilded header \= 136px, each featuring an interior staircase):**  
    * **Two-Story Botanical Conservatory:** Tower-wide passive aura (+15% global Neighbor Happiness & faster Food stock).  
    * **Grand Spiral Library:** Tower-wide passive aura (+20% global Commercial Coin earnings).  
    * **Koi Aquarium Lounge:** Tower-wide passive aura (+25% VIP spawn rate & faster Lobby arrivals).  
* **Interior Staircase Pathing:** Neighbors inside a Landmark floor smoothly climb and descend the interior staircase between the lower and upper levels.  
* **Gate 20 (Visual \+ Structural):** Generate the 3 flat front-view 180×122px Landmark backgrounds via Nano Banana \+ `process_pixel_assets.py`, inspect `_contact_sheet_landmarks.png`, and verify elevator stops, scrolling, and staircase walking in Chrome DevTools. Commit and push.

### **Step 21 — District Prestige & The Skyline Map ("Golden Blueprints")**

* **Milestone Prestige & Skyline Map:** Unlock Prestige upon reaching Floor 25 (or 30). Allow players to preserve their completed tower onto a miniature **Skyline Map** (storing a compact snapshot of District, floors, Neighbors, Couples, and date so players can revisit retired towers anytime in read-only tour/photo mode) and break ground in a new scenic district.  
* **Scenic Districts (Distinct Skybox Palettes \+ Custom Lobby Facades):**  
    * **Sunny Downtown** (v1.0 default)  
    * **Seaside Boardwalk** (turquoise ocean horizon \+ boardwalk Lobby facade)  
    * **Autumn Mountain** (amber-violet ridge \+ timber-lodge Lobby facade)  
    * **Cherry Blossom Station** (sakura dusk sky \+ wooden train-station Lobby facade)  
* **Golden Blueprints:** Prestiging awards Golden Blueprints that permanently **Gild** any chosen floor in future runs—adding gilded gold header trim, instant **2× stock capacity**, and permanent **Auto-Stock**.  
* **Gate 21:** Verify full Prestige cycle (snapshot creation, Skyline Map gallery, revisiting a retired tower, starting a new District, and applying a Golden Blueprint to gild a floor) in Chrome DevTools. Commit and push.

### **Step 22 — v2.0 Integration QA, Save Migration Audit & Production Release (v2.0.0)**

* Run full Chrome DevTools regression testing across mobile viewport (`390×844` / `216×384` scaled canvas): verify `schemaVersion: 3 -> 4` save migration, variable-height Landmark scrolling/elevator stops, Glass Scenic Lift, Forgetful Passengers, all 4 Radio stations, Seasonal Festival presets, Postcard Exporter, `?guest=` Tourist codes, Photo Booth, and District Prestige / Golden Blueprints with zero console errors.  
* **v2.0 FAQ Handbook Expansion:** Append v2.0 FAQ entries (Tower Radio, Seasonal Festivals, Postcards/Tourist Codes/Photo Booth, Forgetful Passengers/Themed Cabs, Double-Height Landmarks, and District Prestige/Golden Blueprints) to `src/data/helpCatalog.ts` across EN/ES/FR.  
* **Economy & Currency Balance Pass:** Perform a dedicated balance audit of Coin and Crystal earning rates, currency conversions, floor/store/roof/treat costs, and Prestige payouts to ensure smooth, gratifying pacing and progression.  
* **Just-in-Time Mayor Cat Mini-Tips (`seenTips: string[]` in `schemaVersion: 4`):** Keep the mandatory 6-step onboarding tutorial focused on the core loop, and show lightweight, non-blocking 1-card Mayor Cat tips (EN/ES/FR, persisted in `seenTips` so each appears once without dim-locking the camera) the first time a player encounters each major v2.0 feature: first `record_player` Tower Radio tap, first Forgetful Passenger riddle, first `?guest=` Tourist arrival, first Double-Height Landmark unlock, and first time reaching Floor 25 (Prestige & Golden Blueprints).  
* Bump PWA service worker cache & manifest version for all new v2.0 assets, run strict `tsc --noEmit` and `npm run build`, deploy updated static bundle (GitHub Pages / Firebase Hosting), commit, push to `main`, and tag `v2.0.0`.

## **Phase 5: v2.5 Visual Variety & Living Tower Overhaul (Steps 23–27)**

### **Step 23 — Data-Driven Visual Registry (VISUAL_CATALOG), Fur Swaps & Ambient Floor Details**

* **Zero-Quota Fur Palette Swaps:** Generate 48-color-locked palette-swap variants of existing Neighbors in `tools/process_pixel_assets.py` (e.g., Calico/Tuxedo Cat, Polar Bear, Arctic Fox, Black Shiba) to immediately multiply cast variety.  
* **Auto-Seeded Starter Decor & Ambient Floor Overlays:** Auto-seed 1–2 randomized starter decor props in newly built apartments so identical wall styles look distinct, and add lightweight Canvas 2D ambient overlays per floor category (rising steam wisps in Food, soft CRT glow flicker in Entertainment, tiny bubbles in Service, gentle plant sway in Recreation).  
* **Gate 23:** Verify backward-compatible save loading (`schemaVersion: 4 -> 5`), fur swaps, and ambient overlays in Chrome DevTools. Commit and push.

### **Step 24A — Quota-Safe Pack A (New Neighbors) & Timber-Brass Elevator Shaft**

* Execute ONLY Step 24A right now using our 48-color Pillow pipeline (quota-safe \~13-asset batch matching Nano Banana's rolling window):  
    * **Pack A — New Neighbors (+12 species, 16×22px):** e.g., Corgi, Hedgehog, Koala, Tanuki, Duck, Deer, Alpaca, Hamster, Seal, Calico Cat, Raccoon, Lop-Eared Bunny.  
    * **Cozy Wood & Brass Mechanical Elevator Shaft (`shaft_segment.png`, `36×68px`):** Replace v1.0's dark black/metallic TDS-style shaft with a warm, visually cohesive timber-and-brass mechanical shaft (warm oak/walnut side beams, riveted bronze guide rails, subtle brass cable/pulley details, and warm recessed backing—plus a matching open-back rail overlay so v2.0's Glass Scenic Lift still reveals live `SkyWeatherSystem` skybox and weather behind the rails). Quantize to the shared 48-color palette and include in `_contact_sheet_v25.png` for Gate 24.  
* **Gate 24A (Visual):** Generate `_contact_sheet_24a.png`, verify 1×/4× species readability, timber-brass shaft alignment, and open-back scenic lift transparency. Commit and push.

### **Step 24B — Quota-Safe Pack B (Apartment Styles)**

Mobile Attachments: None.

Execute ONLY Step 24B right now using our 48-color Pillow pipeline (quota-safe \~4–6 room batch matching Nano Banana's rolling window):

* **Pack B — Apartment Styles (+4–6 rooms, 180×54px):** Generate new flat front-view room styles (e.g., Greenhouse Sunroom, Tatami Zen Suite, Brick Loft, Coastal Cottage, Library Nook, Starry Attic). Center-crop, BOX downscale to 180×54px, quantize to 48-color palette, stamp 2px dark wood floorboard trim at y \= 52..53, and punch transparent window glass (`alpha = 0`) so live `SkyWeatherSystem` skybox shows through. Register all variant IDs into `src/data/visualCatalog.ts`.  
* **Gate 24B (Visual):** Generate `_contact_sheet_24b.png`, inspect window transparency, floorboard alignment, and palette cohesion. Commit and push.

### **Step 24C — Quota-Safe Pack C (Signature Shop Rooms)**

Mobile Attachments: None.

Execute ONLY Step 24C right now using our 48-color Pillow pipeline (quota-safe \~10–12 room batch matching Nano Banana's rolling window):

* **Pack C — Signature Shop Rooms (+10–12 rooms, 180×54px):** Generate unique flat front-view interiors mapped to preset shop names (Ramen Bar, Boba Shop, Cat Café, Bookshop, Plant Nursery, Vinyl Store, Karaoke Lounge, Spa Bathhouse, Arcade, Bakery). Center-crop, BOX downscale to 180×54px, quantize to 48-color palette, stamp 2px floorboard trim at y \= 52..53, and verify unobstructed left elevator doorway frame (x \= 16..34) and front walking lane. Register all room variants into `src/data/visualCatalog.ts`.  
* **Gate 24C (Visual):** Generate `_contact_sheet_24c.png`, verify clear left doorways, walking lanes, and shop aesthetic cohesion. Commit and push.

### **Step 25 — Living Neighbor Idles, Universal Shop Uniforms & Tap-to-Fidget Interactions**

* **Living Neighbor Idles & Blinking:** Add periodic 2px eye blinks (every 3–6 seconds) and context-aware room behaviors: sitting on beds/futons, sleeping with pixel `Zzz` bubbles at night, heart-bubbling when passing a Couple partner, and bobbing with music notes near an active `record_player`.  
* **Universal Shop Uniforms & Cozy Tops (16×10px Pillow Overlays):** Add universal torso overlays in `tools/generate_ui_assets.py` (barista apron, cozy sweater, scarf, bow tie, overalls) anchored to the shared Neighbor body offset, with a Settings toggle to auto-equip shop aprons while working a shift.  
* **Tap-to-Fidget Room Interactions:** Tapping a Neighbor triggers a cute hop \+ reaction emote \+ chirp SFX; tapping an apartment's `floor_lamp` toggles its warm glow; tapping `wall_clock` plays a soft chime.  
* **Animated & Interactive Room Doors (Pure Canvas 2D, Zero New Room Art):** Define each floor's far-left elevator doorway rect (plus the Lobby's central front entrance) in `VISUAL_CATALOG` and draw a palette-matched pixel door overlay that smoothly opens (\~0.25s) whenever a Neighbor or visitor enters or exits from the elevator (or Lobby entrance), cleanly clipping sprites as they step through the doorway before closing behind them. Add tap interactivity: tapping a Commercial shop door rings a cozy shopkeeper bell chime and swings it open; tapping an Apartment door plays a soft knock-knock SFX and makes an inside Neighbor wave/emote.  
* **Tactile Eraser-Style Dirt Scrubbing Minigame (Pure Canvas 2D):** Upgrade the Cleaning/Scrubbing minigame so dirt smudges (`dirt_smudge.png`, scaled up \~1.5×–2× to \~36–48px logical size for comfortable mobile rubbing) are rendered onto an offscreen pixel mask canvas and physically scrubbed away like an eraser as the player drags across them (`globalCompositeOperation = 'destination-out'` pixelated brush \+ soap-bubble/sparkle particles and soft scrub SFX). Once ≥85% of a smudge's opaque pixels are erased, auto-clear the final crumbs with a crisp sparkle-clean burst so players never hunt for stray 1px specks.  
* **Gate 25:** Verify blinking, idle behaviors, torso overlay alignment across species, tap interactions, animated door entry/exit clipping, door tap interactions, real-time eraser scrubbing, and 85% auto-clear threshold in Chrome DevTools. Commit and push.

### **Step 26A — Dynamic Day/Night Interior Lighting, Skybox Parallax & Custom Rooftops / Exterior Trim**

* **Dynamic Day/Night Interior Lighting:** Sync room lighting with `SkyWeatherSystem`—cast subtle warm amber light cones under `floor_lamp` and open shop ceiling bulbs at dusk/night, and apply a cozy twilight dim to sleeping apartments while keeping sprites crisp.  
* **Window Skybox Parallax:** Render drifting clouds, distant birds, rain streaks, and occasional night shooting stars visible through transparent apartment windows.  
* **Unlockable Rooftop Toppers & Exterior Trim:** Add 3–4 swappable Rooftop Terrace themes (Stargazing Observatory, Rooftop Greenhouse, Hot Spring Onsen, Café Patio) plus unlockable exterior facade trim colors, all faithfully reflected in the Full-Tower Postcard Exporter.  
* **Gate 26A:** Verify day/night lighting readability, parallax behind transparent windows, and Rooftop/Trim postcard exports in Chrome DevTools. Commit and push.

### **Step 26B — Comprehensive UI & Visual Polish Overhaul**

Mobile Attachments: None (fresh screenshots optional for visual reference).

Execute ONLY Step 26B right now (quota-light UI redesign, localized EN/ES/FR via I18n, managed by `ModalManager`).

* **Comprehensive UI & Visual Polish Overhaul:** Redesign the Welcome Back (Offline Earnings) screen with warmer, richer composition; add a more detailed HUD and stylistic tactile buttons; replace plain rectangular floor boundaries/headers with stylistic architectural trim; replace simple text-in-rectangle previews (like `F-1`) with richer visual previews; and upgrade Character and Store UI cards with cozy polish (incorporating fresh reference screenshots as needed).  
* **Gate 26B:** Verify redesigned Welcome Back screen, architectural trim, rich floor previews, and upgraded UI cards in Chrome DevTools (`390×844` mobile viewport) with zero slice distortion or console errors. Commit and push.

### **Step 27 — Visual Juice, Reduced-Motion Audit & Production Release (v2.5.0)**

* **Juicy Pixel Polish:** Add dust-puff particle bursts when construction scaffolding clears, golden coin arcs flying to the Coin HUD counter on pickup, Dream Job sparkle bursts, and spring-eased modal transitions—all automatically suppressed when `Reduced Motion` is enabled.  
* **v2.5 FAQ Handbook Expansion:** Append v2.5 FAQ entries (Room Doors & Tap-to-Fidget, Shop Uniforms, Eraser Scrubbing, Custom Rooftops & Exterior Trim) to `src/data/helpCatalog.ts` across EN/ES/FR.  
* **v2.5 Just-in-Time Mini-Tips Extension:** Extend `seenTips` with lightweight, non-blocking 1-card Mayor Cat mini-tips (EN/ES/FR) for first-time v2.5 encounters: upgraded eraser-style Scrubbing minigame ("Rub across the smudge to scrub it clean!"), Shop Uniforms, and Custom Rooftop themes.  
* **Final v2.5.0 QA & Release:** Run full Chrome DevTools regression testing (including `Reduced Motion`, 30 FPS battery saver, and `schemaVersion: 1..4 -> 5` upgrades), bump PWA service worker cache for all v2.5 assets, pass strict `tsc --noEmit` and `npm run build`, redeploy static bundle, commit, push to `main`, and tag `v2.5.0`.

## **Phase 6: v3.0 Gameplay Depth & Minigame Backlog (Future Scoping)**

* **Interactive TowerTalk Feed:** Tap-to-Like heart button (+1 Happiness / small Coin tip), threaded replies between roommates/Couples/coworkers, and reactive posts for redecorating, uniforms, and floor renames.  
* **Minigame Combos & Medals:** Streak multipliers, Bronze/Silver/Gold high-score medals, and a rotating 2× Daily Bonus Minigame on top of existing minigames.  
* **Neighbor Traits & Friendships:** Lightweight personality tags (Night Owl, Early Bird, Sweet Tooth, Bookworm) nudging idle schedules and favorite floors, plus Best Friend pairings alongside Couples.  
* **Floor Star Upgrades (Lv. 1–5):** Mid-game Coin sink to upgrade Commercial floor stock capacity and add gold stars to floor headers.  
* **Tiered Collection Album:** Set-completion rewards tracking species/fur variants, hats, uniforms, companions, shops, Landmarks, and Tourist stamps.  
* **Daily Cozy Goals (3 Quick Tasks):** Local-clock daily mini-tasks paired with the 7-day login gift for a steady Crystal drip.  
* **Optional Extra Bite-Sized Minigames (Cap at 5–6 total to prevent bloat; rotate via Sub-Level / Daily Bonus):**  
    * *Cozy Memory Match* (tile-flip matching using existing icons/hats/Neighbor sprites—zero new Nano Banana art).  
    * *Vinyl Beat Tap* (15–20s rhythm tap synced to Tower Radio loops).  
    * *Petal / Starlight Catch* (quick seasonal skybox catch loop).  
* **Deeper Album Details:** Clicking any Neighbor, species, hat, decor item, or floor in the Album opens a detailed profile/description card with flavor text, stats, and unlock details.  
* **Expanded Mission Library:** Add a large, varied library of 30–50+ Mayor Cat missions across deliveries, stocking, Couples, Rooftop, and minigames for long-term replayability.  
* **Expanded Random Event Variety:** Broaden random Lobby, social feed, Neighbor, and weather mini-events across all applicable systems to keep sessions fresh.