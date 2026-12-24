#!/usr/bin/env python3
"""
Happy High-Rise — Step 12 v1.5 Social UI Pixel-Art Generator
Generates crisp hand-crafted 48-color sprites into public/assets/sprites/social/:
  - Problem Bubbles (12x12): bubble_orange, bubble_blue, bubble_pink
  - Pocket Items    (10x10): item_skateboard, item_comic, item_harmonica,
                             item_handheld, item_sketchbook
  - Snacks          (12x12): snack_latte, snack_ramen, snack_donut,
                             snack_matcha, snack_berry_tart
"""

from __future__ import annotations

from pathlib import Path
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = REPO_ROOT / "public" / "assets" / "sprites" / "social"

# Subset of shared 48-color cozy palette (#1a1624 locked outline)
COLORS: dict[str, tuple[int, int, int, int]] = {
    ".": (0, 0, 0, 0),
    "K": (0x1A, 0x16, 0x24, 255),  # ink outline
    "D": (0x2F, 0x27, 0x38, 255),  # deep plum charcoal
    "G": (0x74, 0x6A, 0x7D, 255),  # warm gray
    "S": (0xA8, 0x9F, 0xA8, 255),  # stone gray
    "V": (0xD4, 0xCA, 0xBF, 255),  # warm dove
    "C": (0xEF, 0xE5, 0xD1, 255),  # butter cream
    "I": (0xFF, 0xF6, 0xE5, 255),  # soft ivory
    "W": (0xFF, 0xFF, 0xFF, 255),  # crisp white
    "E": (0x3D, 0x25, 0x1B, 255),  # espresso wood
    "N": (0x5C, 0x36, 0x24, 255),  # dark walnut
    "B": (0x82, 0x4E, 0x32, 255),  # warm cedar
    "O": (0xA8, 0x6B, 0x3E, 255),  # honey oak
    "H": (0xCF, 0x92, 0x55, 255),  # caramel wood
    "T": (0xE8, 0xBB, 0x7B, 255),  # biscuit tan
    "M": (0x9C, 0x2F, 0x3B, 255),  # crimson berry
    "R": (0xD9, 0x38, 0x48, 255),  # alert crimson
    "r": (0xC9, 0x52, 0x2E, 255),  # burnt terracotta
    "a": (0xE3, 0x7C, 0x3B, 255),  # warm tangerine
    "p": (0xF5, 0xA9, 0x5D, 255),  # apricot orange
    "y": (0xB8, 0x7E, 0x1C, 255),  # antique gold
    "Y": (0xF7, 0xC9, 0x48, 255),  # bright gold
    "u": (0xFF, 0xE8, 0x8F, 255),  # butter yellow
    "f": (0x34, 0x69, 0x49, 255),  # moss green
    "g": (0x5A, 0x9E, 0x6F, 255),  # residential sage
    "L": (0x7B, 0xBD, 0x66, 255),  # frog leaf green
    "l": (0xB4, 0xDB, 0x8C, 255),  # sprout lime
    "t": (0x3B, 0x9C, 0x9C, 255),  # recreation teal
    "q": (0x7E, 0xD1, 0xC8, 255),  # soft aqua mint
    "n": (0x35, 0x55, 0x87, 255),  # slate denim
    "b": (0x4B, 0x7B, 0xB5, 255),  # service slate blue
    "c": (0x4D, 0xA6, 0xFF, 255),  # cyan bevel
    "s": (0x9E, 0xD4, 0xFF, 255),  # sky pastel
    "P": (0xC7, 0x4B, 0x7A, 255),  # magenta
    "k": (0xE3, 0x74, 0x9E, 255),  # rosy cheek pink
    "x": (0xF5, 0xA4, 0xC2, 255),  # pastel pink
    "z": (0xFF, 0xD1, 0xE0, 255),  # blush highlight
}


def save_grid(name: str, grid: list[str], expected_w: int, expected_h: int) -> None:
    assert len(grid) == expected_h, f"{name}: expected {expected_h} rows, got {len(grid)}"
    im = Image.new("RGBA", (expected_w, expected_h), (0, 0, 0, 0))
    px = im.load()
    for y, row in enumerate(grid):
        assert len(row) == expected_w, f"{name} row {y}: expected {expected_w} cols, got {len(row)} ({row!r})"
        for x, ch in enumerate(row):
            assert ch in COLORS, f"{name} unknown color token {ch!r} at ({x},{y})"
            px[x, y] = COLORS[ch]
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    dst = OUT_DIR / f"{name}.png"
    im.save(dst, format="PNG")
    print(f"[OK] social/{name}.png -> {expected_w}x{expected_h}px")


def main() -> None:
    # --- Problem Bubbles (12x12) ---
    # Orange: Snack / Cozy Request (!)
    save_grid(
        "bubble_orange",
        [
            "..KKKKKKKK..",
            ".KppppppppK.",
            "KppppWWppppK",
            "KpaapWWpaapK",
            "KpaapWWpaapK",
            "KpaapWWpaapK",
            "KpaaappaaapK",
            "KaaapWWpaaaK",
            ".KaaaaaaaaK.",
            "..KKKaaKKK..",
            "....KaaK....",
            ".....KK.....",
        ],
        12,
        12,
    )

    # Blue: Friendly Mediation (two cozy dots + gentle smile wave)
    save_grid(
        "bubble_blue",
        [
            "..KKKKKKKK..",
            ".KssssssssK.",
            "KsscbbbbcssK",
            "KsbWWWWWWbsK",
            "KsbWsbbsWbsK",
            "KsbbsWWsbbsK",
            "KsbbWWWWbbsK",
            "KbbbbbbbbbbK",
            ".KnnnnnnnnK.",
            "..KKKnnKKK..",
            "....KnnK....",
            ".....KK.....",
        ],
        12,
        12,
    )

    # Pink: Tower-Wide Crush (sweet pixel heart inside rosy bubble)
    save_grid(
        "bubble_pink",
        [
            "..KKKKKKKK..",
            ".KzzzzzzzzK.",
            "KzzxxkkxxzzK",
            "KzxkRRkRRkxK",
            "KxRRRRRRRRxK",
            "KxRWRRRRRRxK",
            "KxkRRRRRRkxK",
            "KxxxRRRRxxxK",
            ".KkkkRRkkkK.",
            "..KKKPPKKK..",
            "....KPPK....",
            ".....KK.....",
        ],
        12,
        12,
    )

    # --- Pocket Items (10x10) ---
    save_grid(
        "item_skateboard",
        [
            "..........",
            "..........",
            "........KK",
            ".KKKKKKKKK",
            "KHHOTTTTKK",
            "KqqccqqccK",
            ".KKKKKKKK.",
            "..KDK.KDK.",
            "..KKK.KKK.",
            "..........",
        ],
        10,
        10,
    )

    save_grid(
        "item_comic",
        [
            ".KKKKKKKK.",
            "KRRRRWWIIK",
            "KRRYYRRIIK",
            "KRYWWYYIIK",
            "KRRccRRIIK",
            "KcbbcccIIK",
            "KbbYbbbIIK",
            "KNNNNNNWWK",
            ".KKKKKKKK.",
            "..........",
        ],
        10,
        10,
    )

    save_grid(
        "item_harmonica",
        [
            "..........",
            "..........",
            ".KKKKKKKK.",
            "KuuuuuYYY.",
            "KYYYYyYYyK",
            "KEKEKEKEEK",
            "KNNNNNNNNK",
            ".KKKKKKKK.",
            "..........",
            "..........",
        ],
        10,
        10,
    )

    save_grid(
        "item_handheld",
        [
            "..KKKKKK..",
            ".KggLLggK.",
            ".KgKqqKgK.",
            ".KgKqWKgK.",
            ".KgKKKKgK.",
            ".KgKgRggK.",
            ".KgKKggYK.",
            ".KgKgffgK.",
            "..KKKKKK..",
            "..........",
        ],
        10,
        10,
    )

    save_grid(
        "item_sketchbook",
        [
            ".KKKKKKK..",
            "KrrIIIIIK.",
            "KrIbbbIKKK",
            "KrIIIIKYuK",
            "KrIGGGKYYK",
            "KrIIIIKYOK",
            "KrIbbbKKNK",
            "KNNNNNNK..",
            ".KKKKKKK..",
            "..........",
        ],
        10,
        10,
    )

    # --- Snacks (12x12) ---
    # Latte (cozy cream mug with heart latte art & gentle steam)
    save_grid(
        "snack_latte",
        [
            "..W...W.....",
            "...W...W....",
            ".KKKKKKK....",
            "KHHHOHHHKKK.",
            "KIIkIkIIK.CK",
            "KIIIkIIIK.CK",
            "KCCCCCCCKKK.",
            "KCCIIIOOK...",
            "KCCCCCCCK...",
            ".KVVVVVK....",
            ".KKKKKKK....",
            "............",
        ],
        12,
        12,
    )

    # Ramen (warm crimson bowl, golden broth, noodles, green scallion, egg)
    save_grid(
        "snack_ramen",
        [
            "...W...W....",
            "....W...W...",
            ".KKKKKKKKKK.",
            "KuuYYWWLuuYK",
            "KYuYWWYLYuYK",
            "KRRRRRRRRRRK",
            "KMMrRRRRrMMK",
            ".KMMYYYYMMK.",
            ".KMMMMMMMMK.",
            "..KMMMMMMK..",
            "...KKKKKK...",
            "............",
        ],
        12,
        12,
    )

    # Donut (pink strawberry glaze, sprinkles, crisp center hole!)
    save_grid(
        "snack_donut",
        [
            "............",
            "...KKKKKK...",
            ".KKzzzzzzKK.",
            "KzzxYxxxxqKK",
            "Kzxkk..kxxxK",
            "Kxxk....kYxK",
            "KaxrR..kxakK",
            "KTTaaTTaTTTK",
            ".KHHOTTOHHK.",
            "..KKHHHHKK..",
            "....KKKK....",
            "............",
        ],
        12,
        12,
    )

    # Matcha (sage/lime ceramic teacup filled with frothy matcha)
    save_grid(
        "snack_matcha",
        [
            "...W...W....",
            "....W...W...",
            "..KKKKKKKK..",
            ".KllllllllK.",
            ".KlgLLLLglK.",
            ".KIIIIIIIIK.",
            ".KCCggggCCK.",
            ".KCCgLLgCCK.",
            ".KVVggggVVK.",
            "..KVVVVVVK..",
            "..KKKKKKKK..",
            "............",
        ],
        12,
        12,
    )

    # Berry Tart (golden biscuit crust, cream layer, crimson berry + tiny mint leaf)
    save_grid(
        "snack_berry_tart",
        [
            ".....KKlK...",
            "....KRRgKK..",
            "...KRRRRWK..",
            "...KMMRRRK..",
            "..KKKKKKKK..",
            ".KIIIIIIIIK.",
            ".KCCCCCCCCK.",
            ".KTTTTTTTTK.",
            ".KHHHTTHHHK.",
            "..KOOOOOOK..",
            "...KKKKKK...",
            "............",
        ],
        12,
        12,
    )


if __name__ == "__main__":
    main()
