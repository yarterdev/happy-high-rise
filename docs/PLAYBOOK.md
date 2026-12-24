# Happy High-Rise — Cloud Remote Agents Build Playbook (Mobile-First, No Laptop Required)

This is the complete, audited, end-to-end build playbook for **Happy High-Rise** adapted for **Google Antigravity Mobile (Cloud Remote Agents)** with **Google Docs + Repo Sync (`docs/PLAYBOOK.md`)**—so you can build, preview, verify, commit, and deploy the entire offline mobile PWA straight from your phone with zero local machine setup.

## How to Run This Playbook From Antigravity Mobile

1. **First Turn (Step 1):** Connect the Google Docs plugin in Antigravity Mobile, select **Remote Agents** targeting your empty `happy-high-rise` GitHub repo, and send:
`Read "Happy High-Rise — Cloud Remote Agents Build Playbook" in Google Docs and execute ONLY Step 1 (including saving this playbook to docs/PLAYBOOK.md in the repo). Stop at Gate 1.`
1. **All Subsequent Steps (Steps 2A–15):** Because Step 1 commits a local copy to `docs/PLAYBOOK.md` in your repo, every remaining step only needs a 1-line message (plus attaching the listed reference screenshots from your phone album when marked):
`Execute ONLY Step X from docs/PLAYBOOK.md and stop at Gate X. Do not start the next step.`
1. **At Every Verification Gate:** Open the live preview or contact sheet right inside the Antigravity Mobile thread, check diffs in **Review Changes**, and reply:
`Gate X passed — commit and push to main with message "Step X passed".`
1. **If a Step Breaks Before Commit:** Reply:
`Discard uncommitted changes and run git reset --hard && git clean -fd so we return to the last checkpoint.`

## Reference Screenshots Needed (Save in One Phone Album)

| Screenshot | What It Shows / Reference Role | Attach On Steps |
| --- | --- | --- |
| **5887.png** (Tiny Death Star) | Purple "Where've You Been?!" Offline Catch-Up Modal layout | Step 10 |
| **5888.png** (Tiny Death Star) | Commercial floor cutaway, 3 stock pips, CLOSED/STOCK! header, yellow button, HUD & Action Tray | Steps 2B, 4, 7, 9A |
| **5889.png** (Tiny Death Star) | Residential floor cutaway, left elevator shaft alignment, chibi sprite scale & readability | Steps 2A, 4, 5, 6 |
| **5890.png** (Tiny Death Star) | 9-Grid Main Menu & Top Utility Bar layout | Step 9B |
| **5891.png** (Tiny Death Star) | Store Sub-Menu (promo card + 3-over-2 grid) layout | Step 9B |
| **Cats & Soup Mini-Room (1–2 screenshots)** | Warm cozy palette, cute chibi animal charm, furniture warmth, hats & lighting | Steps 2A, 2B, 6 |


*(No attachments needed for Steps 1, 3, 8, 10.5, 11, 12, 13A, 13B, 14, or 15.)*

## Master Build Order

| Phase | Steps | What You End Up With |
| --- | --- | --- |
| Pre-Flight | Step 0 | Antigravity Mobile installed, empty `happy-high-rise` GitHub repo connected, Remote Agents selected, screenshots album ready |
| v1.0 Core | Steps 1, 2A, 2B, 3–8, 9A, 9B, 10 | Playable offline-capable mobile PWA with full tower, 3-queue elevator, Neighbors, hats, shops, minigames, 3 languages (EN/ES/FR), guided tutorial, Photo Mode, Seek-and-Find events, Achievements, 7-day Daily Gift, VIPs, and Offline Modal |
| Dev Tools | Step 10.5 | Silent touch-combo hidden `DevCheatModal` (zero hints for normal players) |
| v1.1 Flow | Step 11 | Real-time skybox (visible through apartment windows), rain buffs, Mayor Cat News Flash, elevator streaks, floor synergies & safe floor swapping |
| v1.5 Social | Steps 12, 13A, 13B, 14 | Food tastes, pocket items, compatibility, zero-penalty mediation rewards, tower-wide crushes, Living Rooftop, and 4 underground Sub-Levels |
| Deploy | Step 15 | Automated GitHub Pages or Google Cloud: Antigravity Apps HTTPS link installable onto your phone's Home Screen |

## Step 0: One-Time Mobile & Cloud Setup (5 Minutes, No Computer Needed)

1. Install **Google Antigravity** from Google Play (Android 14+) or the App Store (iOS 26+), sign in with your Google Account, and enable notifications (`Needs you` and `Finished runs`).
1. Create an empty repository named `happy-high-rise` on GitHub (via GitHub mobile app or mobile browser).
1. In Antigravity Mobile → Plugins / Integrations, connect **GitHub**, **Google Docs**, **Chrome DevTools**, **Modern Web Guidance**, and **Firebase** (or **Google Cloud** for Step 15 deploy).
1. Tap the top environment switcher on the Home page → select **Remote Agents** → target `happy-high-rise`.
1. Put your 5 Tiny Death Star screenshots (`5887.png`–`5891.png`) and 1–2 Cats & Soup Mini-Room screenshots into one album on your phone.
1. Skip all local installs—the cloud sandbox handles Node, Python (`pillow`/`numpy`), and downloads the Silkscreen pixel font automatically in Step 1.

## Phase 1: Core v1.0 Build

### Step 1: Vite + TypeScript 216x384 Shell, Repo Playbook Sync, Cloud Font Fetch & Technical Invariants

Mobile Attachments: None.


You are building "Happy High-Rise" inside a cloud Remote Agent sandbox, targeting a native web 2D pixel-art vertical mobile tower simulation game using Vite, TypeScript (strict mode), and raw HTML5 Canvas—blending Tiny Death Star (exact vertical cutaway layout, left elevator shaft, header stock pips, HUD, 9-grid menu, parody social feed, and VIP drops) with Cats & Soup (warm cozy palette, adorable chibi animal residents, tactile animations, hats, and mini-room decorating).


GLOBAL BRANDING & VOCABULARY LOCK (APPLY ACROSS ALL PHASES):


- Official Title: "Happy High-Rise" (short_name: "High-Rise", package slug: "happy-high-rise")
- Residents = "Neighbors"
- In-Game Social Feed = "TowerTalk"
- Soft Currency = "Coins" (icon: coin.png)
- Premium Currency = "Crystals" (icon: crystal.png)
- Never use Star Wars terms, "Bitizens", "Holonet", "Credits", or "Bux" anywhere in code, filenames, or UI.


STRICT ARCHITECTURE & TECHNICAL INVARIANTS (APPLY ACROSS ALL PHASES):


- Raw HTML5 Canvas 2D (with Math.round() integer pixel alignment on every draw call) for the tower, elevator, NPCs, minigames, and persistent HUD.
- Lightweight vanilla HTML/CSS overlays inside #modal-root ONLY for scrollable menus and inspection dialogs. Manage all modals through a single ModalManager stack so #modal-root pointer-events, Camera pause, and AudioManager ducking never get stuck.
- Do NOT install or use heavy game engines (no Phaser, PixiJS, Three.js) or UI frameworks (no React, Vue, Svelte). Do NOT use Blender.
- ASSET PATH RULE: NEVER use leading-slash "/assets/..." paths anywhere in TypeScript, CSS, or HTML. Always resolve public assets via `${import.meta.env.BASE_URL}assets/...` (or relative `./assets/...` in HTML/CSS) so `base: "./"` deploys cleanly to GitHub Pages and subpath hosts.
- EVENT CLEANUP RULE: Every EventBus subscription MUST return an unsubscribe() function; every modal MUST unsubscribe all listeners on close().
- TOUCH CAPTURE RULE: Use setPointerCapture(e.pointerId) on active drag interactions (tower pan, Clean/Sort minigames) and compute screenToLogical() dynamically via getBoundingClientRect() on every event.
- CLOUD SANDBOX RULE: Because I am steering this build from Antigravity Mobile with no local laptop, verify dependencies inside the cloud sandbox (Node, Python pillow/numpy) and expose a live preview URL / screenshot at the end of every step. Do NOT commit/push until I approve the gate.
- CHROME DEVTOOLS QA RULE: At every Verification Gate, use the Chrome DevTools plugin with mobile portrait emulation (e.g., 390x844) to verify zero console errors, zero network 404s, working touch interactions, and clean `localStorage` persistence (plus PWA Manifest & Service Worker offline audit in Steps 10 and 14).
- MODERN WEB & 2D-ONLY RULE: Follow Modern Web Guidance for mobile PointerEvents, `viewport-fit=cover`, Web Audio unlock, and PWA caching. Keep all art strictly 2D (Nano Banana + Pillow)—do NOT use Meshy or any 3D mesh/Blender pipeline.


Execute ONLY Step 1 right now. Do NOT build gameplay loops yet.


1. Save Local Playbook Copy: Export the complete contents of this Google Doc verbatim into `docs/PLAYBOOK.md` inside the repository so every future step (Step 2A through Step 15) can read instructions directly from `docs/PLAYBOOK.md` without needing to re-read Google Docs.
1. Scaffold a Vite + TypeScript project (vanilla-ts template, package name "happy-high-rise") in the repository root with this exact directory tree:
    - `.gitignore`, `docs/PLAYBOOK.md`, `tools/`
    - `public/assets/sprites/` (`ui`, `floors`, `elevator`, `animals`, `decor`, `icons`, `minigames`, `hats`)
    - `public/assets/fonts/`
    - `public/assets/audio/` (`bgm`, `sfx`)
    - `src/config/ThemeConstants.ts`, `src/locales/`, `src/engine/` (`CanvasStage.ts`, `AssetLoader.ts`, `InputManager.ts`, `Camera.ts`), `src/core/`, `src/models/`, `src/systems/`, `src/entities/`, `src/floors/`, `src/minigames/`, `src/ui/ModalManager.ts`
1. Create `.gitignore` excluding: `node_modules/`, `dist/`, `.DS_Store`, and `tools/raw_renders/`.
1. Cloud Font & Python Setup: Download the open-source OFL Latin-Extended pixel font "Silkscreen" Regular `.ttf` (from Google Fonts' official GitHub repo `google/fonts ofl/silkscreen/Silkscreen-Regular.ttf`) directly into `public/assets/fonts/pixel.ttf` (verify non-zero file size). Also verify `python3 -c "import PIL, numpy"` works in the sandbox (installing `pillow` and `numpy` via pip if missing).
1. Create `src/config/ThemeConstants.ts` exporting immutable branding, layout geometry, and palette constants:
    - GAME_TITLE = "Happy High-Rise", GAME_SHORT_TITLE = "High-Rise", APP_VERSION = "v1.0"
    - SAVE_STORAGE_KEY = "happy_high_rise_save_v1", SAVE_BACKUP_FILENAME = "happy-high-rise-save.json"
    - VIEWPORT_W = 216, VIEWPORT_H = 384 (strict 9:16 portrait logical resolution)
    - SHAFT_WIDTH = 36 (left elevator shaft column, x: 0..36)
    - FLOOR_WIDTH = 180 (right room column, x: 36..216, zero gap)
    - FLOOR_HEIGHT = 68 (12px header bar + 54px room interior + 2px floor divider slab)
    - HEADER_HEIGHT = 12, ROOM_HEIGHT = 54, SLAB_HEIGHT = 2, TOP_HUD_HEIGHT = 20, BOTTOM_HUD_HEIGHT = 24, NPC_FOOT_Y = 64
    - Palette constants: dark navy HUD (#141b2d), cyan bevel (#4da6ff), gold highlight (#f7c948), emerald button (#38b764), crimson alert/close (#d93848), purple offline modal (#6b3fa0), cozy ink outline (#1a1624), plus 6 warm floor header colors (Residential sage #5a9e6f, Food warm orange #d97736, Service slate blue #4b7bb5, Recreation teal #3b9c9c, Retail berry purple #8e5aa6, Entertainment magenta #c74b7a).
1. Create `index.html` (`<title>Happy High-Rise</title>`, `apple-mobile-web-app-capable` meta tag, `viewport-fit=cover`), `src/style.css`, `src/engine/CanvasStage.ts`, and `src/ui/ModalManager.ts`:
    - Render a centered `<canvas width="216" height="384">` inside a full-viewport dark container (`100dvh`, `overscroll-behavior: none`, `touch-action: none`, `user-select: none`).
    - Scale cleanly with CSS `image-rendering: pixelated / crisp-edges` and `ctx.imageSmoothingEnabled = false` on every frame.
    - Mount sibling `<div id="modal-root">` aligned over the scaled canvas (`pointer-events: none` by default), updating CSS variable `--ui-scale` (`renderedCanvasWidth / 216`) on resize, and supporting a `body.large-text` (+20% modal text) accessibility class.
    - Implement `screenToLogical(clientX, clientY)` reading `canvas.getBoundingClientRect()` dynamically on every call.
    - Implement `ModalManager.ts` (`push`, `pop`, `replace`, `closeAll`, `isOpen`) synchronizing `#modal-root` pointer-events, Camera pause, and AudioManager ducking.
    - Load `./assets/fonts/pixel.ttf` via `@font-face`.
1. Create minimal `src/main.ts` rendering a crisp 216x384 test grid displaying "HAPPY HIGH-RISE", 36px shaft zone, 180px floor zone, and top/bottom HUD zones.
1. Run `npm install` and `npx tsc --noEmit`. Start the dev server, verify zero console or 404 errors, capture a screenshot of the 216x384 test grid, and expose the live preview before stopping.


Gate 1: Verify the 216x384 grid in the live preview and confirm `docs/PLAYBOOK.md` exists, then commit and push to `main`.

### Step 2A: Shared 48-Color Pillow Pixel Unifier + Nano Banana Neighbors & VIPs

Mobile Attachments: `5889.png` + 1 Cats & Soup screenshot.


REFERENCE IMAGE RULES (STRICT): Tiny Death Star screenshots = SPRITE SCALE, READABILITY, AND PIXEL DENSITY ONLY. Cats & Soup screenshots = COZY COLOR WARMTH AND ADORABLE CHIBI ANIMAL CHARM ONLY.
Execute ONLY Step 2A right now. Do NOT use Blender.
IMAGE GEN CHECK: Use built-in Nano Banana image generation (or the connected Gemini API image generation model if built-in image gen is unavailable in the cloud sandbox). Do NOT substitute crude Pillow geometric drawings for animals or room backgrounds; if neither image generator is reachable, pause and ask me.


1. Shared 48-Color Pillow Pixel-Art Unifier (`tools/process_pixel_assets.py`):
    - Shared warm cozy 48-color palette (creams, honey/walnut woods, sage & frog greens, soft teal, terracotta/tangerine, berry purple, axolotl/rosy pinks, golds, denim/slate blues, crisp white, cozy ink `#1a1624`).
    - Smart Subject Pipeline: Load RGBA PNG; if corners are opaque or have AI checkerboard/matte artifacts, run tolerance-based corner flood-fill (RGB distance <= 32); threshold alpha (< 128 -> 0), apply 1px alpha erosion on the high-res mask BEFORE downscaling to remove white halos; auto-trim via `getbbox()`; scale preserving aspect ratio into `(target_w - 2, target_h - 2)` via `Image.Resampling.BOX`; place on exact `target_w x target_h` canvas (animals 16x22px centered horizontally, feet flush on y = 21); binary alpha; quantize to 48-color palette (`dither=NONE`); draw 1px `#1a1624` outer silhouette outline.
    - Room Background Pipeline (180x54px): Center-crop opaque rooms to 10:3, BOX downscale to 180x54px, quantize to 48-color palette, stamp 2px dark wood/`#1a1624` floorboard trim at y = 52..53, and support optional `window_cutout` rect (punches transparent glass alpha = 0 inside 1px wood frame for apartments).
    - Support CLI flags (`--only animals`, `--all`).
1. Anchor-Chained Nano Banana Character Generation:
    - Locked style prompt: "Cute cozy 16-bit pixel-art chibi animal character sprite, front-facing slight 3/4 angle, standing straight upright with feet flat at bottom, large rounded head ~55% of height, tiny limbs, bold crisp dark dot eyes, rosy pink cheeks, flat warm two-tone shading, clean silhouette readable at tiny 16x22 pixel game scale, isolated full-body on a pure transparent PNG background, zero drop shadow, zero ground plane, zero text."
    - Generate anchor `tools/raw_renders/animals/cat_orange.png` FIRST, process to 16x22px, and verify silhouette & dot eyes read clearly.
    - Reference `cat_orange.png` to generate 11 Neighbors (`shiba`, `frog_green`, `bear_brown`, `fox_red`, `penguin`, `capybara`, `rabbit_cream`, `otter`, `red_panda`, `owl`, `axolotl_pink`), 3 VIPs (`vip_big_spender`, `vip_level_mover`, `vip_celebrity`), and Mayor Portrait (`tools/raw_renders/icons/mission_portrait.png`, final 24x24px).
1. Run `tools/process_pixel_assets.py --only animals` (plus `mission_portrait.png`), verify exact dimensions (16x22px & 24x24px), generate 4x nearest-neighbor `public/assets/sprites/_contact_sheet_2a.png`, display it in the thread, and stop for approval.


Gate 2A: Pinch-zoom `_contact_sheet_2a.png` in the thread, re-roll any muddy animal, then commit and push to `main`.

### Step 2B: Nano Banana Rooms, Decor & Minigame Props + Pillow UI, Hats & 1-Bit Bitmap Font

Mobile Attachments: `5888.png` + 1 Cats & Soup Mini-Room screenshot.


Execute ONLY Step 2B right now.

STRICT PERSPECTIVE RULE: Use the attached Cats & Soup screenshots strictly for warm color palette, cozy lighting, and furniture/prop style—keep every room background 100% flat straight-on front-view orthographic like Tiny Death Star 5888.png (NEVER isometric or angled corner views).


1. Anchor-Chained Nano Banana Room Backgrounds (`tools/raw_renders/floors/` -> 180x54px):
    - Locked prompt: "Flat orthographic front-view 2D pixel-art cross-section room interior for a vertical tower sim game, strictly straight-on horizontal floor and back wall (zero skewed perspective), warm cozy 16-bit pixel art style, all furniture and props tucked neatly against the back wall leaving the entire front walking lane open and clear, an unobstructed recessed wooden elevator doorway frame near the far-left wall, zero characters, zero text, zero UI."
    - Generate anchor `floor_food.png` first, verify clear left doorway (x = 16..34) and front walking lane, then reference it for `floor_cargo_bay`, `floor_lobby`, `floor_apt_wood`, `floor_apt_pastel`, `floor_retail`, `floor_recreation`, `floor_service`, `floor_entertainment`.
1. Transparent Props via Nano Banana:
    - Elevator cab: `elevator_cab.png` (30x46px)
    - Apartment Decor: Wall (20x18px: `poster_retro`, `wall_clock`, `hanging_vines`), Floor (36x24px: `double_bed`, `tatami_futon`, `woven_rug`), Accent (16x26px: `floor_lamp`, `monstera_plant`, `record_player`).
    - Minigames: `coffee_cup` (48x56px), `teapot` (44x32px), `dirt_smudge` (24x24px), `crate_red`, `crate_blue`, `crate_gold` (24x24px).
    - Process with `tools/process_pixel_assets.py --all`, punching transparent window glass (alpha = 0) into `floor_apt_wood.png` and `floor_apt_pastel.png`.
1. Pillow Pixel-Exact UI, Hats & 1-Bit Bitmap Font:
    - `tools/generate_ui_assets.py`:
        - `ui/` (16x16px 9-slices, 4px border): `panel_hud_bar`, `btn_blue_tile`, `btn_green`, `btn_gold_frame`, `btn_yellow_action`, `btn_red_x`, `panel_purple_modal`, `speech_bubble`.
        - `elevator/`: `shaft_segment.png` (36x68px tileable), `arrow_up.png`, `arrow_down.png` (32x32px).
        - `floors/`: `floor_scaffolding.png` (180x54px transparent overlay).
        - `hats/` (14x10px): `hat_chef`, `hat_beanie`, `hat_leaf`, `hat_crown`, `hat_beret`.
        - `icons/` (12x12px unless noted): `coin`, `crystal`, `person`, `building`, `menu_x`, `alert_excl`, `stock_box`, `hammer`, `vip_crown`, `elev_arrows`, `heart_pink`, `red_x`, `stock_pip_lit`, `silhouette_filled`, `silhouette_empty`, `controller`, `keyhole`, `wrench`, `camera`, `magnifying_glass`, `raindrop`, `umbrella_tiny` (14x10px), `news_badge` (16x10px).
    - `tools/generate_bitmap_font.py`: Bake crisp 1-bit `public/assets/fonts/pixel_font_atlas.png` + `pixel_font_metrics.json` from `public/assets/fonts/pixel.ttf` covering ASCII 32..126 + Latin-1 Extended characters for English, Spanish, and French (`ÁÉÍÓÚÜÑáéíóúüñ¿¡ÀÂÇÈÊËÎÏÔÙÛàâçèêëîïôùû`).
1. Verify every sprite & font atlas exists with exact dimensions, generate `public/assets/sprites/_contact_sheet.png`, display it in the thread, and stop for approval.


Gate 2B: Inspect `_contact_sheet.png` (clear left doorway, transparent apartment windows, aligned floorboards), then commit and push to `main`.

### Step 3: BigNumber, 3-Language i18n (EN/ES/FR), Lo-Fi Audio, Saves & GameManager

Mobile Attachments: None.


Execute ONLY Step 3 right now.


1. `src/models/BigNumber.ts`: Mantissa/exponent class (`fromNumber`, `normalize`, `add`, `subtract` clamped >= 0, `multiplyFloat`, `multiplyBig`, `compare`, `gte`, `clone`, `toJSON`, `fromJSON`, `toFormattedString()`). Formatting: `< 1,000` integer with commas; `10^3..10^12` -> `K, M, B, T`; `10^15+` -> `aa, ab, ac...` (zero `B` collision). Static formulas (`builtFloorCount` = floors with `floorIndex >= 1`): `floorCost = 1000 * (1.15 ^ builtFloorCount)`, `constructionSeconds = Math.min(14400, Math.round(30 * Math.pow(1.18, builtFloorCount)))`.
1. 3-Language Localization (`src/systems/I18n.ts` + `src/locales/en.ts`, `es.ts`, `fr.ts`): English, Spanish, French with browser auto-detection, `{placeholder}` interpolation, live `languageChanged` event, and complete core UI/status/tutorial/settings/achievements/TowerTalk strings.
1. `src/models/GameTypes.ts`: `NeighborData` (including `hatId`), `FloorData`, `UserSettings` (`bgmVolume`, `sfxVolume`, `language`, `hapticsEnabled`, `reducedMotion`, `batterySaver30Fps`, `largeModalText`, `newsFlashEnabled`), `MissionData`, `AchievementData` (8 starter achievements), `DailyLoginState` (`lastClaimDateStr`, `streakDay`), `SeekBountyData`, `TowerTalkPost`.
1. `tools/generate_audio_assets.py` & `src/systems/AudioManager.ts`: Synthesize seamless 8-bar 85 BPM lo-fi loop `bgm/lofi_85bpm.wav` (**22.05 kHz 16-bit mono**, warm Rhodes 7th chords, upright bass, muffled drums, vinyl crackle) + 6 SFX (`tap`, `coin`, `ding`, `perfect`, `build`, `error`). Compress to `.mp3` if `ffmpeg` exists; load via `${import.meta.env.BASE_URL}assets/audio/...` with `.wav` fallback. Resume `AudioContext` on EVERY `pointerdown` and `visibilitychange` (`visible`). Include BGM/SFX GainNodes, `setMenuDuck()`, pitch-randomized SFX, and `haptic(ms)` helper.
1. `src/systems/SaveManager.ts`: `schemaVersion: 1`, `migrateSave(raw)`, auto-save every 15s + transactions + `visibilitychange`/`pagehide`, `exportSaveString()`, validated `importSaveString()`, `resetSave()`.
1. `src/systems/GameManager.ts`: Singleton + EventBus (`on()` returns `unsubscribe`). Starter tower: 2,500 Coins, 15 Crystals, Floor -1 random cozy sub-level (Cozy Cellar, Pantry Vault, or Craft Workshop; internal id `floor_cargo_bay`), Floor 0 Arrivals, Floor 1 Cozy Paw Apts (2 starter Neighbors), Floor 2 Whisker Cafe (Starter Neighbor #1 assigned to Slot 0, Tier 1 stocked; Starter Neighbor #2 On Break), `tutorialStep = 0`, 1 welcoming TowerTalk post, 1 starter Mission. Include `evictNeighbor(id)` atomic cleanup, 50-post cap on `addTowerTalkPost()`, `getPassiveRatePerSec(): BigNumber`, `applyElevatorTimerReduction(floorIndex, 60)`, and `checkAchievements()`.
1. Verify BigNumber edge cases (`10^15 -> 1.00aa`, `10^18 -> 1.00ab`, subtraction clamping), audio files, and `npx tsc --noEmit`. Stop for approval.


Gate 3: Verify test output passes, then commit and push to `main`.

### Step 4: Tower Cross-Section, Bitmap Text, Asset Loader & Touch-Drag Camera

Mobile Attachments: 5888.png + 5889.png.


Execute ONLY Step 4 right now.


1. `src/engine/AssetLoader.ts`: Preload all sprites via `${import.meta.env.BASE_URL}assets/sprites/...` + 1-bit bitmap font atlas (`pixel_font_atlas.png` + metrics) with golden loading bar. Provide `drawSprite`, `drawNineSlice`, and `drawPixelText` (cached color tinting, zero anti-aliasing blur for EN/ES/FR).
1. `src/engine/InputManager.ts` & `src/engine/Camera.ts`: PointerEvent handler with `setPointerCapture`, < 6px tap-vs-drag rule, strict Z-order hit-testing (Minigame -> HUD -> Elevator Controls -> Floating World Buttons/Bubbles/Passenger -> Floor Interiors), dynamic vertical scroll clamping via `getMinFloorIndex()`/`getMaxFloorIndex()`, smooth inertia, `panToFloor()`, auto-pause when `ModalManager.isOpen()`.
1. `src/floors/FloorRenderer.ts` & `src/core/TowerView.ts`: Viewport culling (`[-68, 384 + 68]`), zero-gap floors at x = 36, tileable 36px left Elevator Shaft, floating gold `ADD LEVEL` button opening Apartment vs Commercial (with 5-category picker for Food/Service/Recreation/Retail/Entertainment so players can plan synergies).
1. Wire `src/main.ts requestAnimationFrame(dt)` loop (honoring `batterySaver30Fps`). Verify `npx tsc --noEmit`, zero console/404 errors, capture screenshot, and expose live preview.


Gate 4: Test thumb-scrolling, crisp bitmap text, and ADD LEVEL in the mobile preview. Commit and push to main.

### Step 5: Animal Neighbors, Cosmetic Hats, Authentic TDS Lobby & Manual Elevator

Mobile Attachments: `5889.png`.


Execute ONLY Step 5 right now.


1. `src/entities/ProceduralBounce.ts` & `src/entities/NPCEntity.ts`: Gentle, cozy walk-bob (~3–4 subtle 1px hops/sec synced to walk speed, softened squash/stretch `scaleX 0.965..1.035`, `scaleY 1.035..0.965`; softened further under `reducedMotion`), visible 1px cozy idle breathing even when `vx === 0`, correct facing (`flipX: !facingLeft` so left-facing animal sprites always walk forwards), equipped hat rendering (`hats/<hatId>.png`) anchored via per-species alpha bbox head offset, autonomous floor pacing (x = 24..156), floating popups (`heart_pink`, `+Coins`, `-1 MIN!`).
1. `src/core/ElevatorSystem.ts` & `src/ui/VipChoiceModal.ts`: 30x46px cab at x = 3 with crisp two-panel pixel-art sliding doors (smoothly open on arrival for boarding/exit, smoothly close before moving). Authentic TDS Lobby flow at Arrivals (Floor 0 / Ground Lobby): regular arriving passengers automatically walk into the open elevator cab (no tap prompt) showing target floor `1..maxBuiltFloor` (including under-construction floors, and prioritizing open Residential floors for elevator-only move-ins); VIPs spawn into a 5-VIP max Lobby queue (15% chance every 8–14s) and open a two-button choice modal (`Use Now` vs. `Keep in Lobby`, strictly for VIPs) with gold `"VIP"` bubble. Keep blue Up/Down controls **hidden by default** while browsing so floors stay unobstructed; reveal them only when tapping the **Elevator Alert HUD/Action-Tray button** (`elev_arrows.png`) or the **elevator cab itself** (or pressing `ArrowUp / ArrowDown / W / S`), and auto-hide them on delivery or when tapping away. While riding a VIP, include a compact **`LOBBY`** button right beneath the Up/Down panel to return the VIP to the Lobby queue anytime. Driving uses TDS-style physics (smooth acceleration up to `68 * (1.2 + 0.3 * elevatorSpeedLevel)` px/s, brief coasting deceleration on release, and gentle ease/settle to the nearest floor stop so the cab always rests flush). Arrival opens doors; **for VIPs on any floor >= 1, open a confirmation popup (`Use Here` / `Keep Riding` / `Return to Lobby`) before consuming the VIP**. Confirming delivery plays `playDing()` + `haptic(15)`, awards scaling Coins tip, calls `applyElevatorTimerReduction(floorIndex, 60)` (`-1 MIN!`), transfers the delivered sprite out of the cab doorway onto the destination floor's active entity list (visibly walking in to browse before leaving, or staying permanently if moving into an open apartment), waits 1.5s, closes doors, and smoothly returns cab to Floor 0.
1. Verify `npx tsc --noEmit`, zero console/404 errors, test boarding/physics/doors/VIP cap/VIP drop-off confirm/return-to-lobby/delivered room sprites/tap-to-reveal controls, capture screenshots, and expose live preview.


Gate 5: Board and drive a passenger on your phone preview, confirm gentle bounce/facing, TDS auto-board/5-VIP Lobby, hidden-until-tapped Up/Down overlay, VIP drop-off confirm & return-to-lobby, delivered sprite walking onto destination floor, smooth accel/coast/settle, sliding doors, tip, `-1 MIN!`, and auto-return, then commit and push to `main`.

### Step 6: Residential Floors, Roommate/Couple Chemistry, Hats, Floor Renaming & 3-Slot Decor

Mobile Attachments: 5889.png + 1 Cats & Soup Mini-Room screenshot.


Execute ONLY Step 6 right now.


1. `src/floors/ResidentialFloor.ts`: Sage header bar with renameable name + 4 Neighbor silhouette icons; newly built apartments start empty (`0/4`) with elevator-only move-ins; 4-Neighbor cap supporting 0, 1, or up to 2 Couples (`80% ROOMMATES / 20% COUPLE` roll against an uncoupled roommate); Couple floating hearts; 3 decor anchor slots (wall `(92,24)`, floor `(128,52)`, accent `(56,48)`) drawn behind walking Neighbors.
1. `src/ui/ResidentialInspectModal.ts` (via `ModalManager`): Inline floor rename button; Tab 1 ("NEIGHBORS") with species+hat sprite, Dream Job, skills, Couple/Roommates badge, compact 5-Hat wardrobe picker, and wrapped Move Out button (`"Say goodbye to {Name}?"`, `GameManager.evictNeighbor(id)`); Tab 2 ("DECORATE") with all 9 decor items and live updates; Red [X] close button unsubscribing all listeners.
1. Verify `npx tsc --noEmit`, test renaming/hats/decor, capture screenshot, and expose live preview.


Gate 6: Equip decor + hat, refresh preview to verify `localStorage` persistence, then commit and push to `main`.

### Step 7: Commercial Floors, Scaffolding Timers, 3 Stock Tiers & Dream Jobs

Mobile Attachments: `5888.png`.


Execute ONLY Step 7 right now.


1. `src/floors/CommercialFloor.ts`: All 5 categories with preset commercial floor names (`"WHISKER CAFE"`, `"PAW LAUNDROMAT"`, `"KOI SPA"`, `"ACORN BOOKS"`, `"NEON ARCADE"`), renameable floor names, construction scaffolding + countdown + `HURRY` button (1–5 Crystals scaling) + elevator `-1 MIN!`; exact Tiny Death Star header (3 stock pips on left, localized `CLOSED`/`STOCK!` on right) and yellow right-side action button (`alert_excl.png` / `stock_box.png`); ambient customers buying stock when stocked; 3 worker slots unlocking Tiers 1–3; Dream Job 3.0x bonus (+2 Crystals first assignment); Couple 1.25x synergy.
1. `src/ui/CommercialInspectModal.ts` (via `ModalManager`): Inline rename, 3 worker slots with On Break picker highlighting skill/Dream Job/Couple matches, 3 stock tier cards with RESTOCK button, Floor Manager (15 Crystals) & AUTO-STOCK toggle (free with Level-10 worker).
1. Verify `npx tsc --noEmit`, test worker assignment & CLOSED/STOCK! states, capture screenshot, and expose live preview.


Gate 7: Build a Commercial floor, test scaffolding + `-1 MIN!` + hiring, then commit and push to `main`.

### Step 8: Tactile Restocking Minigames & Auto-Stock

Mobile Attachments: None.


Execute ONLY Step 8 right now. All minigames take top Z-order, pause camera & active-tier Auto-Stock, duck BGM, and auto-close after 1.0s result banner.


1. `src/minigames/PourMinigame.ts` (Food & Entertainment): Rising coffee fill inside `coffee_cup.png`, tilted `teapot.png`, dashed gold target line, rising pitch audio, supports `Spacebar` alongside `pointerdown` for desktop convenience, 100% overflow guard (`OVERFLOW! 1.0x`), +/- 5px precision (`PERFECT POUR! 2.0x VALUE!`).
1. `src/minigames/CleanMinigame.ts` (Service & Recreation): 5 `dirt_smudge.png` on 4.0s timer, `setPointerCapture` + line-segment-to-circle distance (radius 18px) so fast mobile swipes never skip; clear all -> `SPARKLING CLEAN! 1.5x + 1 CRYSTAL!`.
1. `src/minigames/SortMinigame.ts` (Retail): 3 colored crates (`red`, `blue`, `gold`) to matching shelves on 4.0s timer, `setPointerCapture`, wrong-shelf snap-back with `playError()`, all 3 -> `SUPER STOCK! 2.0x VALUE!`.
1. Wire CommercialFloor yellow [Box] button, modal RESTOCK button, and 10s Auto-Stock loop (skipping active minigame tier).
1. Verify `npx tsc --noEmit`, complete a minigame cleanly, capture screenshot, and expose live preview.


Gate 8: Play-test Pour, Clean, and Sort on your phone preview, then commit and push to `main`.

### Step 9A: 1:1 Canvas HUD, 5-Button Action Tray, VIP Powers, Seek-and-Find Events, Photo Mode & Tutorial

Mobile Attachments: 5888.png.


Execute ONLY Step 9A right now.


1. `src/ui/HUDRenderer.ts`: Top bar (Population, `camera.png` Photo Mode button, Floor Count; double-tap pans to Arrivals), Upper-left Mayor Cat Mission Portrait, Bottom bar (Coins + `[+]`, Crystals + `[+]`, green `MENU`), Dynamic 5-button Action Tray at y = 334 (VIP, CLOSED alert, Construction, Restock, Elevator). Photo Mode hides HUD/buttons for 1 tap and exports a 4x PNG (`happy-high-rise-photo.png`).
1. Wire VIP Powers in `ElevatorSystem.ts`: Big Spender (100% buyout of highest stocked tier), Level Mover (free `Move Level` floor-relocation/swap picker at 0 Crystals on any built Residential or Commercial floor; non-movable Lobby/Sub-Level shows clear wrapped hint without consuming the VIP), Celebrity (converts one worker's Dream Job to that floor +2 Crystals).
1. Seek-and-Find Events: Every 3–5 min (when >= 3 Neighbors), Mayor Cat cycles across 3 cozy themes — **Hide & Seek**, **Special Delivery**, and **TowerTalk Spotlight** — offering "{theme}: Find [Neighbor] for +1 Crystal!" (`magnifying_glass.png` badge); tapping them on their floor awards +1 Crystal. Wrapped multi-line toast banners stay visible 5–6s with tap-to-dismiss.
1. `src/ui/TutorialOverlay.ts`: Non-intrusive 3-step Mayor Cat banner for new saves (board passenger -> assign/restock -> ADD LEVEL) with instant SKIP button.
1. Verify `npx tsc --noEmit`, test HUD, Photo Mode, and VIP drop, capture screenshot, and expose live preview.


Gate 9A: Test HUD, Action Tray, Photo Mode, tutorial, and VIP delivery. Commit and push to `main`.

### Step 9B: 9-Grid Main Menu, Store Sub-Menu, TowerTalk, Achievements, Daily Gift & Settings

Mobile Attachments: `5890.png` + `5891.png`.


Execute ONLY Step 9B right now (fully localized EN/ES/FR via I18n, managed by `ModalManager`).


1. `src/ui/MainMenuGrid.ts`: Restyled to Happy High-Rise's cozy **cream parchment (`#f5ebd6`/`#ede0c4`) + oak/walnut wood border (`#7a4b2a`/`#4a2e1b` with `#1a1624` pixel outline)** theme (no TDS sci-fi purple/blue). Persistent Top Utility Bar (Population, Floor Count, `controller.png` Achievements with real Crystal claims, `keyhole.png` Quick-Jump, crisp open-jaw `wrench.png` Settings rendered inside the menu pane so Top Utility Bar stays visible: Language EN/ES/FR switcher, BGM/SFX sliders, Haptics, Reduced Motion, Battery Saver 30 FPS, Large Modal Text, Manual Save, JSON Export/Import, 2-step Normal Reset Save, Credits & About, temporary `Test Offline +2h` button). Zero stray yellow pixels, no `setPointerCapture` on HUD taps, in-place stat/badge updates so ambient sales never drop tile taps, and `#modal-root` `pointer-events: none` when closed. Center 3x3 grid of warm cream/linen beveled pixel cards (`#2b1b12` espresso text): Neighbors, Levels, Album, Store (honey-gold highlight), Connect (records), Inventory, Get Crystals (7-day Daily Login Gift with local `YYYY-MM-DD` reset), TowerTalk (50-post cap + red unread badge), Missions. Oak/walnut Bottom bar + terracotta-red `[X]`.
1. `src/ui/StoreSubMenu.ts`: `5891.png` layout restyled in cozy parchment/wood (honey-gold & parchment promo card with sage-green CTA + 3-over-2 cream beveled grid: Elevators, Exchange, Neighbors (3 Crystals), Levels (5 Crystals), VIPs (4 Crystals)).
1. Verify `npx tsc --noEmit`, run 10 consecutive open → tile → close stress-test cycles in Chrome DevTools, test EN/ES/FR live switching, MENU, Store, Achievements, Settings, and TowerTalk, capture screenshots, and expose live preview.


Gate 9B: Test all 9 tiles, language switch, Daily Gift, Achievements, and Store. Commit and push to `main`.

### Step 10: Offline Modal, Installable Mobile PWA & Final v1.0 QA Audit

Mobile Attachments: `5887.png`.


Execute ONLY Step 10 right now.


1. `src/ui/OfflineModal.ts` (`5887.png` layout, cozy oak/walnut wood + cream parchment `#f5ebd6`/`#ede0c4` + espresso ink + honey-gold + sage-green styling consistently applied from here out): Clamp `elapsedSec >= 0`; advance construction timers by full elapsed time; clamp passive Coin time to 8h (auto-managed/Level-10 shops earn full window; non-auto-managed shops cap at remaining stock value and deplete stock). Warm parchment/honey speech bubble "Welcome Back!" above Mayor Cat seated in a cozy oak/sage armchair with body copy "Mayor Cat kept things cozy while you were out! Your tower earned: [coin.png] [Formatted BigNumber] Coins" (localized cleanly in ES/FR) + sage-green CONTINUE button.
1. PWA Config: `vite-plugin-pwa` with `manifest.webmanifest` (no leading slashes on icon paths), 192x192 & 512x512 icons from `mission_portrait.png`, `<link rel="apple-touch-icon">` in `index.html`, `workbox.globPatterns: ["**/*.{js,css,html,ico,png,svg,ttf,woff2,mp3,wav,json}"]`, and `vite.config.ts base: "./"`.
1. Final v1.0 QA Audit: Zero Star Wars/forbidden terms, zero leading-slash `"/assets/` paths, no heavy frameworks, `#modal-root` click-through + EventBus unsubscribe verified, `Math.round()` + `drawPixelText()`, subtle 2px camera shake (respects `reducedMotion`). Run `npx tsc --noEmit` + `npm run build` + `npm run preview`, test Offline Modal, capture screenshots, and expose live preview.


Gate 10: Test Offline Modal, confirm zero console errors, commit and push to `main` (`"v1.0: Happy High-Rise complete"`).

### Step 10.5: Hidden Developer Cheat Menu (Option 2 Touch Combo)

Mobile Attachments: None.


Execute ONLY Step 10.5 right now.


1. `src/ui/DevComboTracker.ts` inside Settings/MainMenuGrid (zero visible hints): Mayor Cat portrait in Settings header (tap 3x, <= 2s apart) -> Floor Count in persistent Top Utility Bar (tap 2x within 2.5s) -> press & hold `APP_VERSION` footer label for 2.0s (with full mobile touch/selection guards and silent reset on stray tap/cancel/leave/close). Also allow the Backquote (`) key strictly inside `if (import.meta.env.DEV)`.
1. Move `Test Offline +2h` out of public Settings into `DevCheatModal.ts`.
1. `src/ui/DevCheatModal.ts` (memory-only unlock): Economy (`+100K Coins`, `Coins x1,000`, `+100 Crystals`), Tower (`Finish All Construction`, `Restock All Shops 2.0x`, `Max Elevator Speed`, `Unlock All Decor & Hats`), Arrivals (`Summon Neighbor`, `Spawn Big Spender/Level Mover/Celebrity`, `Trigger Seek-and-Find Event`), Offline/Save (`Simulate Offline +2h/+8h`, 2-tap `Hard Reset Save`), conditional v1.1/v1.5 hooks only when present.
1. Verify `npx tsc --noEmit`, `npm run build`, test touch combo, capture screenshot, and expose live preview.


Gate 10.5: Test the touch combo directly on your phone screen in the live preview, test `Coins x1,000`, then commit and push to `main`.

## Phase 2: v1.1 Atmosphere & Flow Update

### Step 11: Real-Time Skybox, Weather Buffs, News Flash, Elevator Streaks & Floor Synergies

Mobile Attachments: None.


Execute ONLY Step 11 right now. Update `APP_VERSION` to `"v1.1"`, `schemaVersion` to `2` (backwards-compatible with v1.0 saves), localized EN/ES/FR.


1. `src/systems/SkyWeatherSystem.ts`: Local-clock pixel sky gradient behind tower AND visible through transparent apartment windows (Sunrise/Day/Golden Hour/Night with twinkling stars); 10–15 min weather cycle (Clear 65%, Cozy Rain 25%, Light Snow 10%); Cozy Rain draws rain streaks, `umbrella_tiny.png` over waiting passengers, `raindrop.png` in Top HUD, and `+20% COZY RUSH` on Food floors. Wire `Cycle Sky / Weather` into `DevCheatModal`.
1. `src/ui/NewsFlashModal.ts`: Quick skippable Mayor Cat news broadcast (`news_badge.png`) on milestones or ~8 min play (never interrupts minigames/modals/elevator; respects `newsFlashEnabled`), 15+ localized mad-libs headlines using live Neighbor/floor names. Wire `Trigger News Flash` into `DevCheatModal`.
1. Elevator Combo Streaks (`ElevatorSystem.ts`): Consecutive non-overshoot deliveries within a 30s window (starting once next passenger is waiting in the 3-slot queue); 3+ streak ("HOT STREAK!") adds gold sparkles, +15% speed, streak badge, and 2x VIP spawn chance.
1. `src/systems/SynergySystem.ts` + Levels `SWAP FLOORS`: Adjacent floor synergies (Food+Entertainment +15% sales, Recreation+Residential +10% stock value, Retail+Food +10% sales, Service+Residential +15% tips) with glowing slab link pips and modal badges. `SWAP FLOORS` atomically updates `floorIndex`, all affected `homeFloorIndex`/`workFloorIndex`, recalculates synergies, and disables during active elevator rides.
1. Verify `npx tsc --noEmit` + `npm run build`, test skybox through windows, swapping, and News Flash, capture screenshot, and expose live preview.


Gate 11: Verify all v1.1 features in the mobile preview, then commit and push to `main` (`"v1.1 passed: Weather, News, Streaks, Synergies"`).

## Phase 3: v1.5 Social & World Expansion ("The Tomodachi Patch")

### Step 12: Nano Banana & Pillow v1.5 Asset Pack

Mobile Attachments: None.


Execute ONLY Step 12 right now using our 48-color Pillow pipeline.


1. Nano Banana World Assets: `rooftop_terrace.png` (180x54px, transparent upper sky so live skybox shows through!), 4 transparent rooftop props (`roof_lights` 160x20, `roof_telescope` 20x24, `roof_koi_fountain` 34x22, `roof_greenhouse` 44x32), and 4 underground sub-level backgrounds (180x54px with 2px floorboard trim: `sub_subway`, `sub_hotspring`, `sub_jazz`, `sub_vault`).
1. Extend and run `tools/process_pixel_assets.py` for `rooftop/` and `sublevels/`.
1. `tools/generate_v15_ui.py` -> `public/assets/sprites/social/`: Problem Bubbles (`bubble_orange`, `bubble_blue`, `bubble_pink`, 12x12), Pocket Items (`item_skateboard`, `item_comic`, `item_harmonica`, `item_handheld`, `item_sketchbook`, 10x10), Snacks (`snack_latte`, `snack_ramen`, `snack_donut`, `snack_matcha`, `snack_berry_tart`, 12x12).
1. Update `AssetLoader.ts`, generate `public/assets/sprites/_contact_sheet_v15.png`, verify transparent rooftop sky, display in thread, and stop.


Gate 12: Inspect `_contact_sheet_v15.png`, then commit and push to `main`.

### Step 13A: Food Tastes, Pocket Items & Compatibility Tester

Mobile Attachments: None.


Execute ONLY Step 13A right now (`schemaVersion: 3`, backwards-compatible migration, localized EN/ES/FR).


1. Extend `NeighborData` with `personality`, `tasteProfile` (partition all 5 snacks without overlap: 1 favorite, 2 likes, 1 dislike, 1 worst), `happinessLevel`/`happinessXp`, `pocketItems`, `activeProblem`, `harmonyBoostUntilMs`.
1. `src/systems/SocialSystem.ts`: Buy snacks from Food floors and feed Neighbors; All-Time Favorite triggers 2s rainbow celebration + +2 Happiness + permanent +5% work profit + TowerTalk post; Like gives XP; Dislike/Worst gives funny wobble + quote (zero penalty).
1. Pocket Items (`NPCEntity.ts`): Gift at Happiness Level 3/6/10 or Dream Job; Neighbors periodically pull them out during idle pauses with custom squash-and-stretch animations.
1. `src/ui/CompatibilityModal.ts`: Deterministic 1–100% compatibility score for any two Neighbors with sprites+hats and localized forecast blurb.
1. Verify `npx tsc --noEmit`, save migration, snack feeding, pocket item, and Compatibility Tester, capture screenshot, and expose live preview.


Gate 13A: Test snacks, pocket items, and Compatibility Tester in mobile preview, then commit and push to `main`.

### Step 13B: Pure-Reward Apartment Problem Bubbles (Requests, Zero-Penalty Mediation & Crushes)

Mobile Attachments: None.


Execute ONLY Step 13B right now (NO naptime dreams, ZERO penalties when bubbles are ignored, localized EN/ES/FR).


1. Spawn floating 12x12 bobbing Problem Bubbles above Residential headers every 60–120s (max 2 active) with an optional compact social bubble alert button in the Action Tray (tapping pans straight to active Problem Bubbles):
    - Orange ("REQUEST"): Snack/vibe request -> Coins + XP + 35% chance for +1 Crystal.
    - Blue ("FRIENDLY MEDIATION" — ZERO PENALTY): 2-choice cozy roommate patch-up -> 5-min HARMONY BOOST (+20% sales/stock value at both workplaces) + 1 Crystal + XP + TowerTalk post.
    - Pink ("TOWER-WIDE CRUSH"): Coach confession (Sweet/Goofy/Bold, odds boosted by Compatibility) -> forms Couple + News Flash + TowerTalk + one-tap "Move In Together" (moves into empty slot OR swaps with single roommate, skipping Step 6's 80/20 roll).
1. Ensure `evictNeighbor(id)` clears bubbles referencing the moved-out Neighbor. Wire `Spawn Problem Bubble (Orange/Blue/Pink)` into `DevCheatModal`.
1. Verify `npx tsc --noEmit`, test Blue mediation and Pink crush, capture screenshot, and expose live preview.


Gate 13B: Test Blue mediation & Pink crush in mobile preview, then commit and push to `main`.

### Step 14: Living Rooftop Terrace, Downward Sub-Levels & Final v1.5 QA

Mobile Attachments: None.


Execute ONLY Step 14 right now (`APP_VERSION = "v1.5"`, localized EN/ES/FR).


1. Living Rooftop Terrace (`RooftopView.ts` + `RooftopModal.ts`): Permanently mounted above `getMaxFloorIndex()` (shifts up on ADD LEVEL) with live `SkyWeatherSystem` behind transparent sky; off-duty Neighbors/Couples stroll & use pocket items; 4 Crystal-unlockable props (String Lights 10C +5% night Coins, Brass Telescope 15C +10% VIP rate, Koi Fountain 20C +15% Happiness XP, Rooftop Greenhouse 25C +10% Food stock capacity).
1. Downward Sub-Levels (`SubLevelSystem.ts`): `EXCAVATE SUB-LEVEL` below `getMinFloorIndex()` unlocking Floor -2 Subway Platform (every 3 min sends Rush Hour wave of 3 high-tipping passengers to Lobby Queue), Floor -3 Geothermal Hot Spring (+10% tower morale Coins + periodic Harmony Boost), Floor -4 Underground Jazz Cellar (+25% Golden Hour/Night sales + music notes), Floor -5 Lost & Found Vault (daily `YYYY-MM-DD` cache: 3–5 Crystals, unowned Pocket Item, Hat, or Decor, falling back to 5 Crystals if all owned). Extend Elevator Shaft downward, keep Camera clamp synced, update Keyhole quick-jumps to Rooftop/Arrivals/Sub-Levels.
1. Persistence, PWA precache (`rooftop/`, `sublevels/`, `social/`, `hats/`), `npx tsc --noEmit`, `npm run build`, `npm run preview`, capture Rooftop & Sub-Levels screenshots, and expose live preview.


Gate 14: Verify Rooftop shift, Sub-Levels, and Keyhole jumps in mobile preview, then commit and push to `main` (`"v1.5: Happy High-Rise Social & World Expansion complete"`).

## Step 15: Zero-Laptop Mobile Deployment & Home Screen Install

- **Option A (Free Automated GitHub Pages CI/CD):** Tell your Cloud Remote Agent:
`Execute Step 15: Create .github/workflows/deploy-pages.yml using official GitHub Pages actions to build dist/ and deploy on every push to main, verify vite.config.ts has base: "./", commit and push, and give me my live URL.`
Then in GitHub mobile → repo **Settings → Pages** → set Source to **GitHub Actions**.
- **Option B (Google Cloud: Antigravity Apps Plugin):** Tell your Cloud Remote Agent:
`Deploy the production dist/ build of Happy High-Rise using Google Cloud: Antigravity Apps and return the live HTTPS URL.`
- **Option C (Firebase Hosting — Fast Static PWA Deploy):** With the **Firebase** plugin connected, tell your Cloud Remote Agent:
`Execute Step 15 (Firebase Hosting): Initialize Firebase Hosting pointing public to dist/ (with clean PWA cache headers for manifest and service worker), run npm run build, deploy via Firebase Hosting, and return my live HTTPS URL.`
- **Install on Phone:** Open your live HTTPS URL in **Chrome (Android)** → menu → **Install app**, or **Safari (iOS)** → **Share** → **Add to Home Screen**.


