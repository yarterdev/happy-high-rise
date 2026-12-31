export interface GlyphMetric {
  x: number;
  y: number;
  w: number;
  h: number;
  ox: number;
  oy: number;
  advance: number;
}

export interface BitmapFontMetrics {
  sourceFont: string;
  size: number;
  lineHeight: number;
  baseline: number;
  atlasWidth: number;
  atlasHeight: number;
  charCount: number;
  glyphs: Record<string, GlyphMetric>;
}

export interface DrawPixelTextOptions {
  align?: "left" | "center" | "right";
  baseline?: "top" | "middle" | "bottom";
  scale?: number;
  shadowColor?: string | null;
  maxWidth?: number;
}

export interface DrawSpriteOptions {
  flipX?: boolean;
  alpha?: number;
}

// Complete manifest of Step 2A + 2B runtime sprites (resolved via import.meta.env.BASE_URL)
const SPRITE_MANIFEST: ReadonlyArray<readonly [string, string]> = [
  // Animals & VIPs (15)
  ["cat_orange", "animals/cat_orange.png"],
  ["shiba", "animals/shiba.png"],
  ["frog_green", "animals/frog_green.png"],
  ["bear_brown", "animals/bear_brown.png"],
  ["fox_red", "animals/fox_red.png"],
  ["penguin", "animals/penguin.png"],
  ["capybara", "animals/capybara.png"],
  ["rabbit_cream", "animals/rabbit_cream.png"],
  ["otter", "animals/otter.png"],
  ["red_panda", "animals/red_panda.png"],
  ["owl", "animals/owl.png"],
  ["axolotl_pink", "animals/axolotl_pink.png"],
  ["vip_big_spender", "animals/vip_big_spender.png"],
  ["vip_level_mover", "animals/vip_level_mover.png"],
  ["vip_celebrity", "animals/vip_celebrity.png"],
  // Floors & scaffolding (10)
  ["floor_apt_pastel", "floors/floor_apt_pastel.png"],
  ["floor_apt_wood", "floors/floor_apt_wood.png"],
  ["floor_cargo_bay", "floors/floor_cargo_bay.png"],
  ["floor_entertainment", "floors/floor_entertainment.png"],
  ["floor_food", "floors/floor_food.png"],
  ["floor_lobby", "floors/floor_lobby.png"],
  ["floor_recreation", "floors/floor_recreation.png"],
  ["floor_retail", "floors/floor_retail.png"],
  ["floor_scaffolding", "floors/floor_scaffolding.png"],
  ["floor_service", "floors/floor_service.png"],
  // Elevator (4 + 3 v2.0 themed cabs)
  ["shaft_segment", "elevator/shaft_segment.png"],
  ["elevator_cab", "elevator/elevator_cab.png"],
  ["cab_glass_scenic", "elevator/cab_glass_scenic.png"],
  ["cab_gold_artdeco", "elevator/cab_gold_artdeco.png"],
  ["cab_wooden_vintage", "elevator/cab_wooden_vintage.png"],
  ["arrow_up", "elevator/arrow_up.png"],
  ["arrow_down", "elevator/arrow_down.png"],
  // Decor (9)
  ["poster_retro", "decor/poster_retro.png"],
  ["wall_clock", "decor/wall_clock.png"],
  ["hanging_vines", "decor/hanging_vines.png"],
  ["double_bed", "decor/double_bed.png"],
  ["tatami_futon", "decor/tatami_futon.png"],
  ["woven_rug", "decor/woven_rug.png"],
  ["floor_lamp", "decor/floor_lamp.png"],
  ["monstera_plant", "decor/monstera_plant.png"],
  ["record_player", "decor/record_player.png"],
  // Step 17 Seasonal Festival Decor (8)
  ["sakura_bonsai", "decor/sakura_bonsai.png"],
  ["petal_garland", "decor/petal_garland.png"],
  ["paper_lantern_string", "decor/paper_lantern_string.png"],
  ["shaved_ice_stand", "decor/shaved_ice_stand.png"],
  ["pumpkin_stack", "decor/pumpkin_stack.png"],
  ["harvest_wreath", "decor/harvest_wreath.png"],
  ["mini_pine_tree", "decor/mini_pine_tree.png"],
  ["cocoa_mug_display", "decor/cocoa_mug_display.png"],
  // Hats & Accessories (5 + 5 v2.0)
  ["hat_chef", "hats/hat_chef.png"],
  ["hat_beanie", "hats/hat_beanie.png"],
  ["hat_leaf", "hats/hat_leaf.png"],
  ["hat_crown", "hats/hat_crown.png"],
  ["hat_beret", "hats/hat_beret.png"],
  ["hat_frog_hood", "hats/hat_frog_hood.png"],
  ["hat_flower_crown", "hats/hat_flower_crown.png"],
  ["acc_round_glasses", "hats/acc_round_glasses.png"],
  ["hat_cat_ears", "hats/hat_cat_ears.png"],
  ["hat_sprout", "hats/hat_sprout.png"],
  // Apartment Companions (4 v2.0 two-frame 16x8px sheets)
  ["pet_duckling", "companions/pet_duckling.png"],
  ["pet_tabby_kitten", "companions/pet_tabby_kitten.png"],
  ["pet_tortoise", "companions/pet_tortoise.png"],
  ["pet_paper_lantern", "companions/pet_paper_lantern.png"],
  // Minigames (6)
  ["coffee_cup", "minigames/coffee_cup.png"],
  ["teapot", "minigames/teapot.png"],
  ["dirt_smudge", "minigames/dirt_smudge.png"],
  ["crate_red", "minigames/crate_red.png"],
  ["crate_blue", "minigames/crate_blue.png"],
  ["crate_gold", "minigames/crate_gold.png"],
  // UI 9-slices (8)
  ["panel_hud_bar", "ui/panel_hud_bar.png"],
  ["btn_blue_tile", "ui/btn_blue_tile.png"],
  ["btn_green", "ui/btn_green.png"],
  ["btn_gold_frame", "ui/btn_gold_frame.png"],
  ["btn_yellow_action", "ui/btn_yellow_action.png"],
  ["btn_red_x", "ui/btn_red_x.png"],
  ["panel_purple_modal", "ui/panel_purple_modal.png"],
  ["speech_bubble", "ui/speech_bubble.png"],
  // Icons (24 incl. mission_portrait)
  ["alert_excl", "icons/alert_excl.png"],
  ["building", "icons/building.png"],
  ["camera", "icons/camera.png"],
  ["coin", "icons/coin.png"],
  ["controller", "icons/controller.png"],
  ["crystal", "icons/crystal.png"],
  ["elev_arrows", "icons/elev_arrows.png"],
  ["hammer", "icons/hammer.png"],
  ["heart_pink", "icons/heart_pink.png"],
  ["keyhole", "icons/keyhole.png"],
  ["magnifying_glass", "icons/magnifying_glass.png"],
  ["menu_x", "icons/menu_x.png"],
  ["mission_portrait", "icons/mission_portrait.png"],
  ["news_badge", "icons/news_badge.png"],
  ["person", "icons/person.png"],
  ["raindrop", "icons/raindrop.png"],
  ["red_x", "icons/red_x.png"],
  ["silhouette_empty", "icons/silhouette_empty.png"],
  ["silhouette_filled", "icons/silhouette_filled.png"],
  ["stock_box", "icons/stock_box.png"],
  ["stock_pip_lit", "icons/stock_pip_lit.png"],
  ["umbrella_tiny", "icons/umbrella_tiny.png"],
  ["vip_crown", "icons/vip_crown.png"],
  ["wrench", "icons/wrench.png"],
  // Rooftop (5, v1.5)
  ["rooftop_terrace", "rooftop/rooftop_terrace.png"],
  ["roof_lights", "rooftop/roof_lights.png"],
  ["roof_telescope", "rooftop/roof_telescope.png"],
  ["roof_koi_fountain", "rooftop/roof_koi_fountain.png"],
  ["roof_greenhouse", "rooftop/roof_greenhouse.png"],
  // Sub-Levels (4, v1.5)
  ["sub_subway", "sublevels/sub_subway.png"],
  ["sub_hotspring", "sublevels/sub_hotspring.png"],
  ["sub_jazz", "sublevels/sub_jazz.png"],
  ["sub_vault", "sublevels/sub_vault.png"],
  // Social UI (13, v1.5)
  ["bubble_orange", "social/bubble_orange.png"],
  ["bubble_blue", "social/bubble_blue.png"],
  ["bubble_pink", "social/bubble_pink.png"],
  ["item_skateboard", "social/item_skateboard.png"],
  ["item_comic", "social/item_comic.png"],
  ["item_harmonica", "social/item_harmonica.png"],
  ["item_handheld", "social/item_handheld.png"],
  ["item_sketchbook", "social/item_sketchbook.png"],
  ["snack_latte", "social/snack_latte.png"],
  ["snack_ramen", "social/snack_ramen.png"],
  ["snack_donut", "social/snack_donut.png"],
  ["snack_matcha", "social/snack_matcha.png"],
  ["snack_berry_tart", "social/snack_berry_tart.png"],
] as const;

/**
 * Preloads all pixel-art sprites and the 1-bit EN/ES/FR bitmap font atlas via
 * `${import.meta.env.BASE_URL}assets/...`. Provides integer-snapped `drawSprite`,
 * `drawNineSlice`, and cached-tint `drawPixelText` with zero anti-aliasing blur.
 */
export class AssetLoader {
  private readonly sprites = new Map<string, HTMLImageElement>();
  private readonly tintedFontCache = new Map<string, HTMLCanvasElement>();
  private fontAtlas: HTMLImageElement | null = null;
  private fontMetrics: BitmapFontMetrics | null = null;
  private loaded = false;

  public static resolveAssetUrl(relativePath: string): string {
    const clean = relativePath.replace(/^\/+/, "");
    return `${import.meta.env.BASE_URL}${clean}`;
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public getSpriteCount(): number {
    return this.sprites.size;
  }

  public getTotalAssetCount(): number {
    return SPRITE_MANIFEST.length + 2; // + font atlas PNG + font metrics JSON
  }

  public async loadAll(onProgress?: (loaded: number, total: number) => void): Promise<void> {
    const total = this.getTotalAssetCount();
    let done = 0;
    const tick = () => {
      done += 1;
      onProgress?.(done, total);
    };

    const spriteTasks = SPRITE_MANIFEST.map(async ([key, rel]) => {
      const url = AssetLoader.resolveAssetUrl(`assets/sprites/${rel}`);
      const img = await this.loadImage(url);
      this.sprites.set(key, img);
      this.sprites.set(rel.replace(/\.png$/, ""), img);
      tick();
    });

    const fontImgTask = this.loadImage(
      AssetLoader.resolveAssetUrl("assets/fonts/pixel_font_atlas.png"),
    ).then((img) => {
      this.fontAtlas = img;
      tick();
    });

    const fontMetaTask = fetch(AssetLoader.resolveAssetUrl("assets/fonts/pixel_font_metrics.json"))
      .then((res) => {
        if (!res.ok) throw new Error(`Failed to fetch bitmap font metrics (${res.status})`);
        return res.json() as Promise<BitmapFontMetrics>;
      })
      .then((meta) => {
        this.fontMetrics = meta;
        tick();
      });

    await Promise.all([...spriteTasks, fontImgTask, fontMetaTask]);
    this.tintedFontCache.clear();
    this.loaded = true;
  }

  private loadImage(url: string): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load sprite: ${url}`));
      img.src = url;
    });
  }

  public getSprite(key: string): HTMLImageElement | undefined {
    return this.sprites.get(key);
  }

  public drawSpriteFrame(
    ctx: CanvasRenderingContext2D,
    key: string,
    sx: number,
    sy: number,
    sw: number,
    sh: number,
    x: number,
    y: number,
    w: number,
    h: number,
    flipX = false,
  ): void {
    const img = this.sprites.get(key);
    if (!img) return;
    const dx = Math.round(x);
    const dy = Math.round(y);
    const dw = Math.round(w);
    const dh = Math.round(h);
    ctx.imageSmoothingEnabled = false;
    if (!flipX) {
      ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
      return;
    }
    ctx.save();
    ctx.translate(dx + dw, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, dw, dh);
    ctx.restore();
  }

  public drawSprite(
    ctx: CanvasRenderingContext2D,
    key: string,
    x: number,
    y: number,
    w?: number,
    h?: number,
    options: DrawSpriteOptions = {},
  ): void {
    const img = this.sprites.get(key);
    if (!img) return;
    const dw = Math.round(w ?? img.width);
    const dh = Math.round(h ?? img.height);
    const dx = Math.round(x);
    const dy = Math.round(y);

    ctx.imageSmoothingEnabled = false;
    const useAlpha = options.alpha !== undefined && options.alpha < 1;
    const useFlip = options.flipX === true;

    if (!useAlpha && !useFlip) {
      ctx.drawImage(img, dx, dy, dw, dh);
      return;
    }

    ctx.save();
    if (useAlpha) {
      ctx.globalAlpha = Math.max(0, Math.min(1, options.alpha ?? 1));
    }
    if (useFlip) {
      ctx.translate(dx + dw, dy);
      ctx.scale(-1, 1);
      ctx.drawImage(img, 0, 0, dw, dh);
    } else {
      ctx.drawImage(img, dx, dy, dw, dh);
    }
    ctx.restore();
  }

  /**
   * Renders a 16x16px 9-slice UI panel/button cleanly at integer coordinates.
   */
  public drawNineSlice(
    ctx: CanvasRenderingContext2D,
    key: string,
    x: number,
    y: number,
    w: number,
    h: number,
    border = 4,
  ): void {
    const img = this.sprites.get(key);
    if (!img) return;
    const dx = Math.round(x);
    const dy = Math.round(y);
    const dw = Math.max(border * 2, Math.round(w));
    const dh = Math.max(border * 2, Math.round(h));
    const sw = img.width;
    const sh = img.height;
    const b = Math.min(border, Math.floor(sw / 2), Math.floor(sh / 2));

    const midSW = sw - b * 2;
    const midSH = sh - b * 2;
    const midDW = dw - b * 2;
    const midDH = dh - b * 2;

    ctx.imageSmoothingEnabled = false;
    // Corners
    ctx.drawImage(img, 0, 0, b, b, dx, dy, b, b);
    ctx.drawImage(img, sw - b, 0, b, b, dx + dw - b, dy, b, b);
    ctx.drawImage(img, 0, sh - b, b, b, dx, dy + dh - b, b, b);
    ctx.drawImage(img, sw - b, sh - b, b, b, dx + dw - b, dy + dh - b, b, b);
    // Edges
    if (midDW > 0) {
      ctx.drawImage(img, b, 0, midSW, b, dx + b, dy, midDW, b);
      ctx.drawImage(img, b, sh - b, midSW, b, dx + b, dy + dh - b, midDW, b);
    }
    if (midDH > 0) {
      ctx.drawImage(img, 0, b, b, midSH, dx, dy + b, b, midDH);
      ctx.drawImage(img, sw - b, b, b, midSH, dx + dw - b, dy + b, b, midDH);
    }
    // Center
    if (midDW > 0 && midDH > 0) {
      ctx.drawImage(img, b, b, midSW, midSH, dx + b, dy + b, midDW, midDH);
    }
  }

  private getTintedFontCanvas(color: string): HTMLCanvasElement | null {
    if (!this.fontAtlas) return null;
    const cached = this.tintedFontCache.get(color);
    if (cached) return cached;

    const c = document.createElement("canvas");
    c.width = this.fontAtlas.width;
    c.height = this.fontAtlas.height;
    const g = c.getContext("2d");
    if (!g) return null;
    g.imageSmoothingEnabled = false;
    g.drawImage(this.fontAtlas, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = "source-over";
    this.tintedFontCache.set(color, c);
    return c;
  }

  public getFontLineHeight(scale = 1): number {
    return (this.fontMetrics?.lineHeight ?? 10) * Math.max(1, Math.round(scale));
  }

  public measurePixelText(text: string, scale = 1): number {
    if (!this.fontMetrics || text.length === 0) return 0;
    const s = Math.max(1, Math.round(scale));
    let width = 0;
    for (const ch of text) {
      const glyph = this.fontMetrics.glyphs[ch] ?? this.fontMetrics.glyphs[ch.toUpperCase()] ?? this.fontMetrics.glyphs["?"];
      width += (glyph ? glyph.advance : 4) * s;
    }
    return Math.max(0, width - s);
  }

  private fitTextToWidth(text: string, maxWidth: number, scale: number): string {
    if (this.measurePixelText(text, scale) <= maxWidth) return text;
    const ellipsis = "...";
    const ellW = this.measurePixelText(ellipsis, scale);
    if (maxWidth <= ellW) return "";
    let out = "";
    for (const ch of text) {
      const candidate = out + ch;
      if (this.measurePixelText(candidate, scale) + ellW > maxWidth) break;
      out = candidate;
    }
    return out + ellipsis;
  }

  /**
   * Draws crisp 1-bit bitmap text with cached color tinting and zero anti-aliasing blur.
   * Supports EN/ES/FR accented glyphs baked into `pixel_font_atlas.png`.
   */
  public drawPixelText(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    color = "#fff6e5",
    options: DrawPixelTextOptions = {},
  ): void {
    const metrics = this.fontMetrics;
    if (!metrics || !this.fontAtlas || text.length === 0) return;

    const scale = Math.max(1, Math.round(options.scale ?? 1));
    const align = options.align ?? "left";
    const baseline = options.baseline ?? "top";
    const drawStr =
      options.maxWidth !== undefined ? this.fitTextToWidth(text, options.maxWidth, scale) : text;
    if (!drawStr) return;

    const totalW = this.measurePixelText(drawStr, scale);
    let startX = Math.round(x);
    if (align === "center") {
      startX = Math.round(x - totalW / 2);
    } else if (align === "right") {
      startX = Math.round(x - totalW);
    }

    const lineH = metrics.lineHeight * scale;
    let startY = Math.round(y);
    if (baseline === "middle") {
      // Visual cap-height center in baked 8px Silkscreen atlas sits at ~5.5px (glyph rows 3..7)
      startY = Math.round(y - 5.5 * scale);
    } else if (baseline === "bottom") {
      startY = Math.round(y - lineH);
    }

    ctx.imageSmoothingEnabled = false;

    const pass = (tint: string, ox: number, oy: number) => {
      const atlasCanvas = this.getTintedFontCanvas(tint);
      if (!atlasCanvas) return;
      let cursorX = startX + ox;
      const baseY = startY + oy;
      for (const ch of drawStr) {
        const g =
          metrics.glyphs[ch] ??
          metrics.glyphs[ch.toUpperCase()] ??
          metrics.glyphs[" "];
        if (!g) continue;
        if (g.w > 0 && g.h > 0) {
          ctx.drawImage(
            atlasCanvas,
            g.x,
            g.y,
            g.w,
            g.h,
            Math.round(cursorX + g.ox * scale),
            Math.round(baseY + g.oy * scale),
            g.w * scale,
            g.h * scale,
          );
        }
        cursorX += g.advance * scale;
      }
    };

    if (options.shadowColor) {
      pass(options.shadowColor, scale, scale);
    }
    pass(color, 0, 0);
  }
}
