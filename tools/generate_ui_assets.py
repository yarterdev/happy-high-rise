#!/usr/bin/env python3
"""
Happy High-Rise — Step 2B Pixel-Exact Pillow UI, Elevator, Scaffolding, Hats & Icons Generator.

Generates 100% crisp, binary-alpha, 48-color-palette-harmonized pixel art sprites:
  - ui/       (16x16px 9-slices, 4px border): 8 assets
  - elevator/ (shaft_segment 36x68, arrow_up/down 32x32): 3 assets
  - floors/   (floor_scaffolding 180x54 transparent overlay): 1 asset
  - hats/     (14x10px): 5 assets
  - icons/    (12x12px unless noted): 23 assets
"""

from __future__ import annotations

from pathlib import Path
from PIL import Image, ImageDraw

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = REPO_ROOT / "public" / "assets" / "sprites"

# Palette colors matching tools/process_pixel_assets.py exactly
INK = (0x1A, 0x16, 0x24, 255)
CLEAR = (0, 0, 0, 0)
WHITE = (0xFF, 0xFF, 0xFF, 255)
IVORY = (0xFF, 0xF6, 0xE5, 255)
CREAM = (0xEF, 0xE5, 0xD1, 255)
DOVE = (0xD4, 0xCA, 0xBF, 255)
STONE = (0xA8, 0x9F, 0xA8, 255)
GRAY = (0x74, 0x6A, 0x7D, 255)
SLATE_DARK = (0x4C, 0x42, 0x57, 255)
CHARCOAL = (0x2F, 0x27, 0x38, 255)
NAVY_HUD = (0x14, 0x1B, 0x2D, 255)  # UI HUD bar tone from ThemeConstants
NAVY_DEEP = (0x1F, 0x33, 0x54, 255)
DENIM = (0x35, 0x55, 0x87, 255)
BLUE_SLATE = (0x4B, 0x7B, 0xB5, 255)
CYAN = (0x4D, 0xA6, 0xFF, 255)
SKY = (0x9E, 0xD4, 0xFF, 255)
GOLD_DARK = (0xB8, 0x7E, 0x1C, 255)
GOLD_MID = (0xE0, 0xAA, 0x2B, 255)
GOLD = (0xF7, 0xC9, 0x48, 255)
BUTTER = (0xFF, 0xE8, 0x8F, 255)
EMERALD_DARK = (0x22, 0x42, 0x34, 255)
EMERALD_MID = (0x34, 0x69, 0x49, 255)
EMERALD = (0x5A, 0x9E, 0x6F, 255)
EMERALD_BRIGHT = (0x38, 0xB7, 0x64, 255)
LEAF = (0x7B, 0xBD, 0x66, 255)
LIME = (0xB4, 0xDB, 0x8C, 255)
TEAL_DARK = (0x23, 0x5E, 0x63, 255)
TEAL = (0x3B, 0x9C, 0x9C, 255)
AQUA = (0x7E, 0xD1, 0xC8, 255)
MAROON = (0x5E, 0x1E, 0x2C, 255)
CRIMSON_DARK = (0x9C, 0x2F, 0x3B, 255)
CRIMSON = (0xD9, 0x38, 0x48, 255)
ORANGE = (0xD9, 0x77, 0x36, 255)
APRICOT = (0xF5, 0xA9, 0x5D, 255)
PURPLE_DARK = (0x45, 0x27, 0x66, 255)
PURPLE = (0x6B, 0x3F, 0xA0, 255)
BERRY = (0x8E, 0x5A, 0xA6, 255)
LAVENDER = (0xC2, 0x92, 0xD6, 255)
PLUM_ROSE = (0x7A, 0x28, 0x4E, 255)
MAGENTA = (0xC7, 0x4B, 0x7A, 255)
ROSE = (0xE3, 0x74, 0x9E, 255)
PINK = (0xF5, 0xA4, 0xC2, 255)
BLUSH = (0xFF, 0xD1, 0xE0, 255)
ESPRESSO = (0x3D, 0x25, 0x1B, 255)
WALNUT = (0x5C, 0x36, 0x24, 255)
CEDAR = (0x82, 0x4E, 0x32, 255)
OAK = (0xA8, 0x6B, 0x3E, 255)
CARAMEL = (0xCF, 0x92, 0x55, 255)
TAN = (0xE8, 0xBB, 0x7B, 255)


def save_img(img: Image.Image, rel_path: str) -> None:
    dst = OUT_DIR / rel_path
    dst.parent.mkdir(parents=True, exist_ok=True)
    img.save(dst, format="PNG")
    print(f"[OK] {rel_path} -> {img.size[0]}x{img.size[1]}px")


def draw_ascii_sprite(rows: list[str], legend: dict[str, tuple[int, int, int, int]]) -> Image.Image:
    h = len(rows)
    w = len(rows[0])
    img = Image.new("RGBA", (w, h), CLEAR)
    px = img.load()
    for y, row in enumerate(rows):
        assert len(row) == w, f"Row {y} width {len(row)} != {w}: {row!r}"
        for x, ch in enumerate(row):
            px[x, y] = legend.get(ch, CLEAR)
    return img


def make_nine_slice(
    outer: tuple[int, int, int, int],
    highlight: tuple[int, int, int, int],
    body: tuple[int, int, int, int],
    shadow: tuple[int, int, int, int],
    inner_bevel: tuple[int, int, int, int] | None = None,
    round_corners: bool = True,
) -> Image.Image:
    """Create a crisp 16x16px 9-slice panel/button with a 4px border zone."""
    img = Image.new("RGBA", (16, 16), CLEAR)
    px = img.load()
    for y in range(16):
        for x in range(16):
            # Rounded pixel corners
            if round_corners and (x in (0, 15) and y in (0, 15)):
                px[x, y] = CLEAR
                continue
            # Outer ink frame
            if x == 0 or y == 0 or x == 15 or y == 15:
                px[x, y] = outer
            elif round_corners and ((x == 1 and y == 1) or (x == 14 and y == 1) or (x == 1 and y == 14) or (x == 14 and y == 14)):
                px[x, y] = outer
            # 1px top/left highlight bevel
            elif y == 1 or x == 1:
                px[x, y] = highlight
            # 1px bottom/right shadow bevel
            elif y == 14 or x == 14:
                px[x, y] = shadow
            # Optional 2nd-ring border accent
            elif inner_bevel is not None and (x == 2 or y == 2 or x == 13 or y == 13):
                px[x, y] = inner_bevel
            # Inner highlight shimmer strip
            elif y == 2:
                px[x, y] = highlight
            elif y == 13:
                px[x, y] = shadow
            else:
                px[x, y] = body
    return img


def generate_ui_9slices() -> None:
    # 1. panel_hud_bar — dark navy HUD with cyan bevel
    save_img(make_nine_slice(INK, CYAN, NAVY_HUD, NAVY_DEEP, inner_bevel=DENIM, round_corners=False), "ui/panel_hud_bar.png")
    # 2. btn_blue_tile — 9-grid / menu tile
    save_img(make_nine_slice(INK, SKY, DENIM, NAVY_DEEP, inner_bevel=CYAN), "ui/btn_blue_tile.png")
    # 3. btn_green — emerald primary action / MENU / CONTINUE
    save_img(make_nine_slice(INK, LIME, EMERALD_BRIGHT, EMERALD_DARK, inner_bevel=EMERALD), "ui/btn_green.png")
    # 4. btn_gold_frame — ADD LEVEL / VIP gold frame
    save_img(make_nine_slice(INK, BUTTER, CHARCOAL, GOLD_DARK, inner_bevel=GOLD), "ui/btn_gold_frame.png")
    # 5. btn_yellow_action — right-side floor action button (STOCK! / CLOSED)
    save_img(make_nine_slice(INK, BUTTER, GOLD_MID, GOLD_DARK, inner_bevel=GOLD), "ui/btn_yellow_action.png")
    # 6. btn_red_x — crimson close button
    save_img(make_nine_slice(INK, PINK, CRIMSON, MAROON, inner_bevel=CRIMSON_DARK), "ui/btn_red_x.png")
    # 7. panel_purple_modal — offline / Mayor Cat purple frame
    save_img(make_nine_slice(INK, LAVENDER, PURPLE, PURPLE_DARK, inner_bevel=BERRY), "ui/panel_purple_modal.png")
    # 8. speech_bubble — crisp ivory dialogue bubble with dark ink border
    save_img(make_nine_slice(INK, WHITE, IVORY, DOVE, inner_bevel=CREAM), "ui/speech_bubble.png")


def generate_elevator_and_scaffolding() -> None:
    # 1. shaft_segment.png (36x68px tileable elevator shaft)
    shaft = Image.new("RGBA", (36, 68), (0x1D, 0x22, 0x33, 255))
    d = ImageDraw.Draw(shaft)
    # Dark interior backing with subtle vertical steel bands
    d.rectangle([0, 0, 35, 67], fill=(0x1A, 0x1E, 0x2E, 255))
    # Outer vertical structural pillars (left x=0..3, right x=32..35)
    d.rectangle([0, 0, 3, 67], fill=SLATE_DARK)
    d.rectangle([0, 0, 0, 67], fill=INK)
    d.rectangle([3, 0, 3, 67], fill=GRAY)
    d.rectangle([32, 0, 35, 67], fill=SLATE_DARK)
    d.rectangle([32, 0, 32, 67], fill=INK)
    d.rectangle([35, 0, 35, 67], fill=INK)
    # Center twin elevator cables
    d.rectangle([14, 0, 14, 67], fill=GRAY)
    d.rectangle([21, 0, 21, 67], fill=GRAY)
    d.rectangle([15, 0, 15, 67], fill=CHARCOAL)
    d.rectangle([22, 0, 22, 67], fill=CHARCOAL)
    # Horizontal steel girder braces (seamlessly tileable every 68px)
    for by in (0, 34, 66):
        d.rectangle([4, by, 31, min(67, by + 1)], fill=CHARCOAL)
    # Tiny rivets & recessed cyan shaft guide lights
    for ry in (10, 26, 44, 60):
        d.rectangle([1, ry, 2, ry + 1], fill=INK)
        d.rectangle([33, ry, 34, ry + 1], fill=INK)
    for ly in (16, 50):
        d.rectangle([6, ly, 7, ly + 3], fill=DENIM)
        d.rectangle([7, ly + 1, 7, ly + 2], fill=CYAN)
        d.rectangle([28, ly, 29, ly + 3], fill=DENIM)
        d.rectangle([28, ly + 1, 28, ly + 2], fill=CYAN)
    # Floor divider tick on far-left/right matching SLAB_HEIGHT=2 at bottom
    d.rectangle([4, 66, 31, 67], fill=INK)
    save_img(shaft, "elevator/shaft_segment.png")

    # 2 & 3. arrow_up.png / arrow_down.png (32x32px beveled blue elevator control buttons)
    for name, pointing_up in [("arrow_up", True), ("arrow_down", False)]:
        btn = Image.new("RGBA", (32, 32), CLEAR)
        bd = ImageDraw.Draw(btn)
        # Beveled rounded blue control button
        bd.rounded_rectangle([0, 0, 31, 31], radius=4, fill=INK)
        bd.rounded_rectangle([1, 1, 30, 30], radius=3, fill=CYAN)
        bd.rounded_rectangle([2, 2, 29, 29], radius=2, fill=DENIM)
        bd.rectangle([3, 3, 28, 4], fill=BLUE_SLATE)
        bd.rectangle([3, 27, 28, 28], fill=NAVY_DEEP)
        # Crisp segmented retro pixel arrow
        cx = 16
        if pointing_up:
            # Triangle tip
            for i in range(8):
                bd.rectangle([cx - i - 1, 6 + i, cx + i, 6 + i], fill=SKY if i < 4 else CYAN)
            # Segmented stem bars
            for sy, sh in [(15, 2), (18, 2), (21, 2), (24, 1)]:
                bd.rectangle([cx - 4, sy, cx + 3, sy + sh - 1], fill=CYAN if sy < 21 else BLUE_SLATE)
        else:
            # Segmented stem bars
            for sy, sh in [(6, 1), (8, 2), (11, 2), (14, 2)]:
                bd.rectangle([cx - 4, sy, cx + 3, sy + sh - 1], fill=BLUE_SLATE if sy < 11 else CYAN)
            # Triangle tip
            for i in range(8):
                bd.rectangle([cx - (7 - i) - 1, 17 + i, cx + (7 - i), 17 + i], fill=CYAN if i < 4 else SKY)
        save_img(btn, f"elevator/{name}.png")

    # 4. floor_scaffolding.png (180x54px transparent construction scaffolding overlay)
    scaf = Image.new("RGBA", (180, 54), CLEAR)
    sd = ImageDraw.Draw(scaf)
    # Dark plank floor & mid catwalk deck
    for dy in (24, 50):
        sd.rectangle([0, dy, 179, dy + 3], fill=INK)
        sd.rectangle([0, dy + 1, 179, dy + 2], fill=OAK)
        for px_x in range(0, 180, 12):
            sd.rectangle([px_x, dy + 1, px_x, dy + 2], fill=WALNUT)
    # Vertical steel poles
    for vx in (6, 44, 88, 132, 172):
        sd.rectangle([vx, 0, vx + 3, 53], fill=INK)
        sd.rectangle([vx + 1, 0, vx + 2, 53], fill=GRAY)
        sd.rectangle([vx + 1, 0, vx + 1, 53], fill=STONE)
    # Diagonal X-bracing bays
    bays = [(8, 44), (46, 88), (90, 132), (134, 172)]
    for x0, x1 in bays:
        for y0, y1 in [(2, 24), (27, 50)]:
            sd.line([(x0, y0), (x1, y1)], fill=INK, width=2)
            sd.line([(x1, y0), (x0, y1)], fill=INK, width=2)
            sd.line([(x0, y0), (x1, y1)], fill=GOLD_MID, width=1)
            sd.line([(x1, y0), (x0, y1)], fill=GOLD_MID, width=1)
    # Cozy yellow/black caution tape banner top-right
    for tx in range(12, 168, 6):
        c = GOLD if (tx // 6) % 2 == 0 else CHARCOAL
        sd.rectangle([tx, 4, min(168, tx + 5), 6], fill=c)
    sd.rectangle([12, 3, 168, 3], fill=INK)
    sd.rectangle([12, 7, 168, 7], fill=INK)
    # Stacked tiny wood planks left
    sd.rectangle([16, 44, 34, 49], fill=INK)
    sd.rectangle([17, 45, 33, 48], fill=CARAMEL)
    sd.rectangle([17, 46, 33, 46], fill=TAN)
    # Tiny orange traffic cone right
    sd.rectangle([156, 48, 163, 49], fill=INK)
    sd.rectangle([157, 45, 162, 48], fill=ORANGE)
    sd.rectangle([158, 42, 161, 45], fill=APRICOT)
    sd.rectangle([159, 41, 160, 42], fill=INK)
    sd.rectangle([158, 46, 161, 46], fill=IVORY)
    save_img(scaf, "floors/floor_scaffolding.png")


def generate_hats() -> None:
    """5 cozy cosmetic hats sized exactly 14x10px to sit atop 16x22 animal heads."""
    # hat_chef (puffy white chef toque)
    save_img(draw_ascii_sprite([
        "....oooooo....",
        "..ooWWWWWWoo..",
        ".oWWWoWWoWWWo.",
        ".oWWWWCWWWWWo.",
        ".oWWWWCWWWWWo.",
        "..oWWCCCCWWo..",
        "...oWWWWWWo...",
        "...oCCCCCCo...",
        "...oDDDDDDo...",
        "...oooooooo...",
    ], {"o": INK, "W": WHITE, "C": CREAM, "D": DOVE}), "hats/hat_chef.png")

    # hat_beanie (cozy terracotta-berry knit beanie w/ pom-pom)
    save_img(draw_ascii_sprite([
        "......oo......",
        ".....oCCo.....",
        "....oooooo....",
        "..ooRRPPRRoo..",
        ".oRRPPPPPPPRo.",
        ".oRRRRRRRRRRo.",
        ".oDDDDRRDDDRo.",
        ".oDCRCDCRCDCo.",
        ".oDDDDDDDDDDo.",
        ".oooooooooooo.",
    ], {"o": INK, "C": CREAM, "R": CRIMSON, "P": ROSE, "D": CRIMSON_DARK}), "hats/hat_beanie.png")

    # hat_leaf (Cats & Soup style cute sprout leaf hat)
    save_img(draw_ascii_sprite([
        ".......oooo...",
        ".....ooLLLLoo.",
        "....oLLGGGGGo.",
        "....oLGgGGGoo.",
        "...o..ogooo...",
        "...o..o.......",
        "....ooo.......",
        "..ooGGooo.....",
        ".oGLLGGGo.....",
        "..oooooo......",
    ], {"o": INK, "L": LIME, "G": LEAF, "g": EMERALD_MID}), "hats/hat_leaf.png")

    # hat_crown (shiny gold royal crown with berry gem)
    save_img(draw_ascii_sprite([
        "..o...oo...o..",
        ".oYo.oYYo.oYo.",
        ".oYo.oBYo.oYo.",
        ".oYoYoBYYoYYo.",
        ".oYYYYYYYYYYo.",
        ".oYGGYRRGYGGYo"[0:14],
        ".oYYYYRRYYYYo.",
        ".oGGGGGGGGGGYo"[0:14],
        ".oDDDDDDDDDDo.",
        ".oooooooooooo.",
    ], {"o": INK, "Y": GOLD, "B": BUTTER, "G": GOLD_MID, "D": GOLD_DARK, "R": CRIMSON}), "hats/hat_crown.png")

    # hat_beret (cozy magenta artist beret)
    save_img(draw_ascii_sprite([
        "......oo......",
        "....ooPPoo....",
        "..ooPPBBPPoo..",
        ".oPPMMMMMMPPo.",
        "oMMMMMMMMMMMMo",
        "oMMMMMMMMDDMMo",
        ".oMMMMDDDDMMo.",
        "..ooDDDDDDoo..",
        "...oooooooo...",
        "..............",
    ], {"o": INK, "B": PINK, "P": ROSE, "M": MAGENTA, "D": PLUM_ROSE}), "hats/hat_beret.png")


def generate_icons() -> None:
    """23 crisp pixel icons (12x12px, except umbrella_tiny 14x10 and news_badge 16x10)."""
    # coin (bright gold coin with specular highlight)
    coin = Image.new("RGBA", (12, 12), CLEAR)
    cd = ImageDraw.Draw(coin)
    cd.ellipse([1, 1, 10, 10], fill=GOLD, outline=INK)
    cd.arc([2, 2, 9, 9], start=180, end=315, fill=BUTTER)
    cd.arc([2, 2, 9, 9], start=15, end=140, fill=GOLD_DARK)
    cd.rectangle([5, 3, 6, 8], fill=GOLD_DARK)
    cd.rectangle([4, 4, 5, 7], fill=BUTTER)
    save_img(coin, "icons/coin.png")

    # crystal (cyan/blue faceted gem)
    save_img(draw_ascii_sprite([
        ".....oo.....",
        "....oWWo....",
        "...oWSSSo...",
        "..oWSSCCCo..",
        ".oWWSSCCCDo.",
        "oWWSSSCCCCDo",
        "oSSCCCCCCDDо"[0:11] + "o",
        ".oSCCCCCDDo.",
        "..oCCCCDDo..",
        "...oCCDDo...",
        "....oDDo....",
        ".....oo.....",
    ], {"o": INK, "W": WHITE, "S": SKY, "C": CYAN, "D": DENIM}), "icons/crystal.png")

    # person (cute population silhouette)
    save_img(draw_ascii_sprite([
        "....oooo....",
        "...oSSSSo...",
        "...oSWWSo...",
        "...oSSSSo...",
        "....oooo....",
        "...oCCCCo...",
        "..oCCCCCCo..",
        ".oCCCDDCCCo.",
        ".oCCDDDDCCo.",
        ".oDDDDDDDDo.",
        "..oDDDDDDo..",
        "..oooooooo..",
    ], {"o": INK, "W": WHITE, "S": SKY, "C": CYAN, "D": BLUE_SLATE}), "icons/person.png")

    # building (floor count icon)
    save_img(draw_ascii_sprite([
        "..oooooooo..",
        "..oCCCCCCo..",
        "..oCWWCWCo..",
        "..oCCCCCCo..",
        "..oCWWCWCo..",
        "..oCCCCCCo..",
        "..oCWWCWCo..",
        "..oCCCCCCo..",
        "..oCWWCWCo..",
        "..oCCDDCCo..",
        ".ooCCDDCCoo.",
        ".oooooooooo.",
    ], {"o": INK, "C": DOVE, "W": SKY, "D": DENIM}), "icons/building.png")

    # menu_x (crisp white hamburger/X toggle menu glyph)
    save_img(draw_ascii_sprite([
        "............",
        ".oooooooooo.",
        ".oWWWWWWWWo.",
        ".oDDDDDDDDo.",
        ".oooooooooo.",
        ".oWWWWWWWWo.",
        ".oDDDDDDDDo.",
        ".oooooooooo.",
        ".oWWWWWWWWo.",
        ".oDDDDDDDDo.",
        ".oooooooooo.",
        "............",
    ], {"o": INK, "W": WHITE, "D": CREAM}), "icons/menu_x.png")

    # alert_excl (amber/white exclamation mark)
    save_img(draw_ascii_sprite([
        "....oooo....",
        "...oWWWWo...",
        "...oWYYWo...",
        "...oWYYWo...",
        "...oWWWWo...",
        "....oWWo....",
        "....oWWo....",
        "....oooo....",
        "....oooo....",
        "...oWWWWo...",
        "...oYYYYo...",
        "....oooo....",
    ], {"o": INK, "W": WHITE, "Y": BUTTER}), "icons/alert_excl.png")

    # stock_box (crisp white shipping crate matching Tiny Death Star)
    save_img(draw_ascii_sprite([
        "............",
        ".oooooooooo.",
        "oWWWWWWWWWWo",
        "oCDDDDDDDDCо"[0:11] + "o",
        ".oWWWWWWWWo.",
        ".oWCCWWCCWo.",
        ".oWWCCCCWWo.",
        ".oWWWWWWWWo.",
        ".oWCCCCCCWo.",
        ".oCCCCCCCCo.",
        "..oooooooo..",
        "............",
    ], {"o": INK, "W": WHITE, "C": CREAM, "D": DOVE}), "icons/stock_box.png")

    # hammer (construction icon)
    save_img(draw_ascii_sprite([
        "....ooooo...",
        "...oWWWWWo..",
        "..oWWSSSWWo.",
        "..oSSSSDDDo.",
        "...ooooooo..",
        ".....oKo....",
        "....oKWo....",
        "...oKWo.....",
        "..oKWo......",
        ".oKWo.......",
        ".ooo........",
        "............",
    ], {"o": INK, "W": WHITE, "S": STONE, "D": GRAY, "K": CARAMEL}), "icons/hammer.png")

    # vip_crown (tiny gold VIP badge)
    save_img(draw_ascii_sprite([
        "............",
        ".o...oo...o.",
        "oYo.oYYo.oYo",
        "oYo.oBYo.oYo",
        "oYoYoBYYoYYo",
        "oYYYYYYYYYYo",
        "oYYYRYYRYYYo",
        "oYGGYGGYGGYo",
        "oDDDDDDDDDDo",
        ".oooooooooo.",
        "............",
        "............",
    ], {"o": INK, "B": BUTTER, "Y": GOLD, "G": GOLD_MID, "D": GOLD_DARK, "R": CRIMSON}), "icons/vip_crown.png")

    # elev_arrows (up/down red/white elevator badge)
    save_img(draw_ascii_sprite([
        ".....oo.....",
        "....oWWo....",
        "...oWWWWo...",
        "..oWWWWWWo..",
        ".oWWWWWWWWo.",
        "..oooooooo..",
        "..oooooooo..",
        ".oWWWWWWWWo.",
        "..oWWWWWWo..",
        "...oWWWWo...",
        "....oWWo....",
        ".....oo.....",
    ], {"o": INK, "W": WHITE}), "icons/elev_arrows.png")

    # heart_pink
    save_img(draw_ascii_sprite([
        "............",
        "..ooo..ooo..",
        ".oPPPooPPPo.",
        "oPBBPPPPPPRo",
        "oPBPPPPPPPRo",
        "oPPPPPPPPPRo",
        ".oPPPPPPPRo.",
        "..oPPPPPRo..",
        "...oPPPRo...",
        "....oPRo....",
        ".....oo.....",
        "............",
    ], {"o": INK, "B": BLUSH, "P": ROSE, "R": MAGENTA}), "icons/heart_pink.png")

    # red_x (unstocked pip / close glyph)
    save_img(draw_ascii_sprite([
        ".oo......oo.",
        "oRRo....oRRo",
        "oPRRo..oRPPo",
        ".oPRRooRPRo.",
        "..oRRRRRRo..",
        "...oRRRRo...",
        "...oRDDDo...",
        "..oRDRRRDo..",
        ".oRDo..oDRo.",
        "oRDo....oDRo",
        "ooo......ooo",
        "............",
    ], {"o": INK, "P": PINK, "R": CRIMSON, "D": MAROON}), "icons/red_x.png")

    # stock_pip_lit (bright emerald lit pip)
    save_img(draw_ascii_sprite([
        "..oooooooo..",
        ".oLLLLLLLLo.",
        "oLLWWWWLLLLo",
        "oLWWEEEELLGo",
        "oLLEEEEEEGGo",
        "oEEEEEEEEGGo",
        "oEEEEEEEEGGo",
        "oEEEGGGGGGGo",
        "oGGGGDDDDGGo",
        ".oDDDDDDDDo.",
        "..oooooooo..",
        "............",
    ], {"o": INK, "W": WHITE, "L": LIME, "E": EMERALD_BRIGHT, "G": EMERALD, "D": EMERALD_DARK}), "icons/stock_pip_lit.png")

    # silhouette_filled (occupied apartment slot)
    save_img(draw_ascii_sprite([
        "....oooo....",
        "...oWWWWo...",
        "...oWWWWo...",
        "...oWWWWo...",
        "....oooo....",
        "...oWWWWo...",
        "..oWWWWWWo..",
        "..oWWWWWWo..",
        "..oWWWWWWo..",
        "..oWCCCCWo..",
        "..oCCCCCCo..",
        "...oooooo...",
    ], {"o": INK, "W": IVORY, "C": CREAM}), "icons/silhouette_filled.png")

    # silhouette_empty (empty apartment slot)
    save_img(draw_ascii_sprite([
        "....oooo....",
        "...o....o...",
        "...o.oo.o...",
        "...o....o...",
        "....oooo....",
        "...o....o...",
        "..o..oo..o..",
        "..o.o..o.o..",
        "..o.o..o.o..",
        "..o..oo..o..",
        "..o......o..",
        "...oooooo...",
    ], {"o": CREAM}), "icons/silhouette_empty.png")

    # controller (Achievements icon)
    save_img(draw_ascii_sprite([
        "............",
        "............",
        "..oooooooo..",
        ".oCCCCCCCCo.",
        "oCCWCCCCRCRo",
        "oCWWWCCCGCCo",
        "oCCWCCCCBCRo",
        "oCCCDDDDDCCo",
        ".oCCooooCCo.",
        ".ooo....ooo.",
        "............",
        "............",
    ], {"o": INK, "C": DOVE, "D": GRAY, "W": NAVY_HUD, "R": CRIMSON, "G": EMERALD_BRIGHT, "B": CYAN}), "icons/controller.png")

    # keyhole (Quick-Jump / Floor Directory icon) — crisp 3-floor stacked directory bars with gold jump arrow
    save_img(draw_ascii_sprite([
        ".oooooooooo.",
        "oWWWWWWWooGo",
        "oWBBBBBWooGo",
        "oWWWWWWWoGGo",
        "oWBBBBBWooGo",
        "oWWWWWWWoooo",
        "oWBBBBBWooGo",
        "oWWWWWWWoGGo",
        "oWBBBBBWooGo",
        "oWWWWWWWooGo",
        "oDDDDDDDooGo",
        ".oooooooooo.",
    ], {"o": INK, "W": CREAM, "B": OAK, "D": GOLD_DARK, "G": GOLD_MID}), "icons/keyhole.png")

    # wrench (Settings icon) — crisp 12x12 pixel cog/gear with dark outline
    save_img(draw_ascii_sprite([
        "....oooo....",
        "..o.oWWo.o..",
        ".oWoSSSSoWo.",
        ".oSSSSSSSWo.",
        "oSSSooooSSSo",
        "oWSSo..oSSDo",
        "oWSSo..oSSDo",
        "oSSSooooSSSo",
        ".oSDSSSDSSo.",
        ".oDoSSSDDo..",
        "..o.oDDo.o..",
        "....oooo....",
    ], {"o": INK, "W": WHITE, "S": STONE, "D": GRAY}), "icons/wrench.png")

    # camera (Photo Mode icon)
    save_img(draw_ascii_sprite([
        "............",
        "...ooooo....",
        "..oSSDDSo...",
        ".oooooooooo.",
        "oCCCCCCCCCCo",
        "oCCoSSSoCRCo",
        "oCoSWWWSoCCo",
        "oCoSWBBSoCCo",
        "oCCoSSSoDDDo",
        "oDDDDDDDDDDo",
        ".oooooooooo.",
        "............",
    ], {"o": INK, "C": DOVE, "D": GRAY, "S": NAVY_HUD, "W": SKY, "B": CYAN, "R": CRIMSON}), "icons/camera.png")

    # magnifying_glass (Seek-and-Find bounty icon)
    save_img(draw_ascii_sprite([
        "..oooo......",
        ".oSSSSo.....",
        "oSWWWWSo....",
        "oSWBBWSo....",
        "oSBBBBSo....",
        ".oSSSSoo....",
        "..ooooKWo...",
        "......oKWo..",
        ".......oKWo.",
        "........oKo.",
        ".........oo.",
        "............",
    ], {"o": INK, "S": STONE, "W": WHITE, "B": SKY, "K": CARAMEL}), "icons/magnifying_glass.png")

    # raindrop (weather HUD icon)
    save_img(draw_ascii_sprite([
        ".....oo.....",
        "....oWWo....",
        "....oSSo....",
        "...oSWSSo...",
        "...oSSCCo...",
        "..oSSCCCCo..",
        "..oSWCCCCo..",
        "..oCCCCCCo..",
        "..oCCDDCCo..",
        "...oDDDDo...",
        "....oooo....",
        "............",
    ], {"o": INK, "W": WHITE, "S": SKY, "C": CYAN, "D": BLUE_SLATE}), "icons/raindrop.png")

    # umbrella_tiny (14x10px over waiting passengers during Cozy Rain)
    save_img(draw_ascii_sprite([
        "......oo......",
        "...oooWWooo...",
        "..oRRWWRRPRo..",
        ".oRRRWWPRRRRo.",
        "oRPRRRRRRPRPRo",
        "oooooooooooooo",
        "......o.......",
        "......o.......",
        ".....oo.......",
        ".....o........",
    ], {"o": INK, "W": IVORY, "R": CRIMSON, "P": ROSE}), "icons/umbrella_tiny.png")

    # news_badge (16x10px Mayor Cat News Flash badge)
    save_img(draw_ascii_sprite([
        ".oooooooooooooo.",
        "oRRRRRRRRRRRRRRo",
        "oRWWWRRRWWRRWWWo"[0:16],
        "oRWWWRWWRRRWWWRo"[0:16],
        "oRRRRRRRRRRRRRRo",
        "oWWWWWWWWWWWWWWo",
        "oWGGGWGGGGGGGGWo",
        "oWGGGWCCCCCCCCWo",
        "oWWWWWWWWWWWWWWo",
        ".oooooooooooooo.",
    ], {"o": INK, "R": CRIMSON, "W": IVORY, "G": GRAY, "C": DOVE}), "icons/news_badge.png")


def main() -> None:
    generate_ui_9slices()
    generate_elevator_and_scaffolding()
    generate_hats()
    generate_icons()
    print("[DONE] Generated all 40 UI/Elevator/Scaffolding/Hat/Icon sprites!")


if __name__ == "__main__":
    main()
