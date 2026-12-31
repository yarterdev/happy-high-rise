#!/usr/bin/env python3
"""
Happy High-Rise — Shared 48-Color Pillow Pixel-Art Unifier

Supports:
  --only animals      Process all 16x22px animal Neighbors & VIPs (+ mission_portrait if present)
  --only portrait     Process only 24x24px mission_portrait.png
  --only floors       Process 180x54px room backgrounds (for Step 2B)
  --only props        Process decor/elevator/minigame props (for Step 2B)
  --contact-sheet-2a  Generate 4x nearest-neighbor public/assets/sprites/_contact_sheet_2a.png
  --all               Process all configured asset groups found in tools/raw_renders/
"""

from __future__ import annotations

import argparse
from collections import deque
from pathlib import Path
from typing import Iterable

import numpy as np
from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = REPO_ROOT / "tools" / "raw_renders"
OUT_DIR = REPO_ROOT / "public" / "assets" / "sprites"

# Shared warm cozy 48-color palette (exact 48 distinct RGB colors)
COZY_PALETTE_HEX: list[str] = [
    # Ink & deep neutrals (4)
    "#1a1624",  # 0  cozy ink outline (locked)
    "#2f2738",  # 1  deep plum charcoal
    "#4c4257",  # 2  muted slate plum
    "#746a7d",  # 3  soft warm gray
    # Light neutrals & creams (5)
    "#a89fa8",  # 4  stone gray
    "#d4cabf",  # 5  warm dove
    "#efe5d1",  # 6  butter cream
    "#fff6e5",  # 7  soft ivory
    "#ffffff",  # 8  crisp white
    # Honey / walnut woods & browns (6)
    "#3d251b",  # 9  espresso wood
    "#5c3624",  # 10 dark walnut
    "#824e32",  # 11 warm cedar
    "#a86b3e",  # 12 honey oak
    "#cf9255",  # 13 caramel wood
    "#e8bb7b",  # 14 biscuit tan
    # Terracotta, tangerine, fox reds & crimson (6)
    "#5e1e2c",  # 15 deep maroon
    "#9c2f3b",  # 16 crimson berry
    "#d93848",  # 17 alert crimson
    "#c9522e",  # 18 burnt terracotta
    "#e37c3b",  # 19 warm tangerine / fox
    "#f5a95d",  # 20 apricot orange
    # Golds & cozy yellows (4)
    "#b87e1c",  # 21 antique gold
    "#e0aa2b",  # 22 honey gold
    "#f7c948",  # 23 bright gold highlight
    "#ffe88f",  # 24 butter yellow
    # Sage, frog & cozy greens (5)
    "#224234",  # 25 pine shadow
    "#346949",  # 26 moss green
    "#5a9e6f",  # 27 residential sage
    "#7bbd66",  # 28 frog leaf green
    "#b4db8c",  # 29 sprout lime
    # Soft teals & mint (3)
    "#235e63",  # 30 deep teal
    "#3b9c9c",  # 31 recreation teal
    "#7ed1c8",  # 32 soft aqua mint
    # Denim, slate & cyan blues (5)
    "#1f3354",  # 33 deep navy denim
    "#355587",  # 34 slate denim
    "#4b7bb5",  # 35 service slate blue
    "#4da6ff",  # 36 cyan bevel
    "#9ed4ff",  # 37 sky pastel
    # Berry purples & lavender (4)
    "#452766",  # 38 deep violet
    "#6b3fa0",  # 39 modal purple
    "#8e5aa6",  # 40 retail berry purple
    "#c292d6",  # 41 soft lavender
    # Axolotl, rosy pinks & magenta (6)
    "#7a284e",  # 42 plum rose
    "#c74b7a",  # 43 entertainment magenta
    "#e3749e",  # 44 rosy cheek pink
    "#f5a4c2",  # 45 axolotl pastel pink
    "#ffd1e0",  # 46 blush highlight
    "#d49e8a",  # 47 rosy beige / fur mid
]

assert len(COZY_PALETTE_HEX) == 48, f"Expected 48 colors, got {len(COZY_PALETTE_HEX)}"
assert len(set(COZY_PALETTE_HEX)) == 48, "Duplicate hex colors in COZY_PALETTE_HEX"


def hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


PALETTE_RGB = np.array([hex_to_rgb(h) for h in COZY_PALETTE_HEX], dtype=np.int16)
INK_RGBA = (*hex_to_rgb("#1a1624"), 255)
INK_RGB = hex_to_rgb("#1a1624")
WOOD_FRAME_RGBA = (*hex_to_rgb("#5c3624"), 255)
WOOD_TRIM_LIGHT = (*hex_to_rgb("#824e32"), 255)

ANIMAL_NAMES = [
    "cat_orange",
    "shiba",
    "frog_green",
    "bear_brown",
    "fox_red",
    "penguin",
    "capybara",
    "rabbit_cream",
    "otter",
    "red_panda",
    "owl",
    "axolotl_pink",
    "vip_big_spender",
    "vip_level_mover",
    "vip_celebrity",
]

# Floor window cutouts (Step 2B extends/uses these)
FLOOR_WINDOW_CUTOUTS: dict[str, list[tuple[int, int, int, int]]] = {
    "floor_apt_wood": [(56, 10, 26, 20), (118, 10, 26, 20)],
    "floor_apt_pastel": [(60, 9, 28, 22), (120, 9, 28, 22)],
}

# Reproducible 1px surgical polish fixes applied after quantization + outline
# (cleans stray edge quantization pixels & restores crisp #1a1624 dot eyes)
SPRITE_PIXEL_FIXES: dict[str, list[tuple[int, int, str]]] = {
    "capybara": [
        # Clean stray magenta edge pixels
        (14, 2, "#a86b3e"),
        (14, 6, "#cf9255"),
        (14, 15, "#a86b3e"),
        # Crisp sleepy dot eyes
        (3, 6, "#1a1624"),
        (4, 6, "#1a1624"),
        (10, 6, "#1a1624"),
        (11, 6, "#1a1624"),
    ],
    "cat_orange": [
        (4, 9, "#1a1624"),
        (9, 9, "#1a1624"),
    ],
    "shiba": [
        (4, 8, "#1a1624"),
        (9, 8, "#1a1624"),
    ],
    "bear_brown": [
        (4, 8, "#1a1624"),
        (9, 8, "#1a1624"),
    ],
    "otter": [
        (1, 7, "#a86b3e"),
        (4, 8, "#1a1624"),
        (8, 8, "#1a1624"),
    ],
    "rabbit_cream": [
        (4, 9, "#1a1624"),
        (9, 9, "#1a1624"),
    ],
    "frog_green": [
        (4, 3, "#1a1624"),
        (4, 4, "#1a1624"),
        (11, 3, "#1a1624"),
        (11, 4, "#1a1624"),
    ],
    "fox_red": [
        (4, 10, "#1a1624"),
        (8, 10, "#1a1624"),
    ],
    "vip_big_spender": [
        (4, 8, "#1a1624"),
        (9, 8, "#1a1624"),
    ],
    "vip_level_mover": [
        (3, 8, "#1a1624"),
        (8, 8, "#1a1624"),
    ],
    "mission_portrait": [
        (7, 13, "#1a1624"),
        (14, 13, "#1a1624"),
    ],
}

# Reproducible enclosed interior white/matte hole cutouts (e.g. cup/teapot handles)
HANDLE_HOLE_SEEDS: dict[str, list[tuple[int, int]]] = {
    "coffee_cup": [(38, 35)],
    "teapot": [(37, 16)],
}

# Reproducible high-res enclosed pure-white hole cutouts punched BEFORE BOX downscaling
# (prevents white halo bleed inside wreath center, awning gaps, lantern loops, mug handles)
RAW_HOLE_SEEDS: dict[str, list[tuple[int, int]]] = {
    "harvest_wreath": [(513, 305)],
    "shaved_ice_stand": [(215, 396), (168, 403), (513, 401)],
    "paper_lantern_string": [(208, 360), (498, 424), (784, 360)],
    "sakura_bonsai": [(353, 465), (310, 433)],
    "cocoa_mug_display": [(191, 395)],
}


def punch_raw_white_holes(arr: np.ndarray, seeds: list[tuple[int, int]]) -> np.ndarray:
    """BFS flood-fill enclosed high-res pure-white/near-white background holes to alpha=0."""
    h, w, _ = arr.shape
    out = arr.copy()
    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    def is_bg_white(y: int, x: int) -> bool:
        if out[y, x, 3] < 128:
            return False
        r, g, b = int(out[y, x, 0]), int(out[y, x, 1]), int(out[y, x, 2])
        return r >= 228 and g >= 228 and b >= 228 and (max(r, g, b) - min(r, g, b)) <= 18

    for sx, sy in seeds:
        if 0 <= sy < h and 0 <= sx < w and is_bg_white(sy, sx):
            visited[sy, sx] = True
            q.append((sy, sx))

    while q:
        cy, cx = q.popleft()
        out[cy, cx] = (0, 0, 0, 0)
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_bg_white(ny, nx):
                visited[ny, nx] = True
                q.append((ny, nx))
    return out


def punch_enclosed_holes(arr: np.ndarray, seeds: list[tuple[int, int]]) -> np.ndarray:
    """BFS flood-fill enclosed low-saturation white/cream/gray matte pixels to alpha=0."""
    h, w, _ = arr.shape
    out = arr.copy()
    visited = np.zeros((h, w), dtype=bool)
    punched = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    def is_matte(y: int, x: int) -> bool:
        if out[y, x, 3] < 128:
            return False
        r, g, b = int(out[y, x, 0]), int(out[y, x, 1]), int(out[y, x, 2])
        spread = max(r, g, b) - min(r, g, b)
        lum = 0.299 * r + 0.587 * g + 0.114 * b
        return spread <= 32 and lum >= 150

    for sx, sy in seeds:
        if 0 <= sy < h and 0 <= sx < w and is_matte(sy, sx):
            visited[sy, sx] = True
            q.append((sy, sx))

    while q:
        cy, cx = q.popleft()
        out[cy, cx] = (0, 0, 0, 0)
        punched[cy, cx] = True
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_matte(ny, nx):
                visited[ny, nx] = True
                q.append((ny, nx))

    # Crisp 1px #1a1624 inner rim on any remaining gray matte fringe bordering the punched hole
    if np.any(punched):
        for y in range(h):
            for x in range(w):
                if out[y, x, 3] < 128:
                    continue
                touches_hole = any(
                    0 <= y + dy < h and 0 <= x + dx < w and punched[y + dy, x + dx]
                    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1))
                )
                if touches_hole:
                    r, g, b = int(out[y, x, 0]), int(out[y, x, 1]), int(out[y, x, 2])
                    spread = max(r, g, b) - min(r, g, b)
                    if spread <= 24:
                        out[y, x] = INK_RGBA
    return out


def detect_corner_bg_colors(arr: np.ndarray) -> list[np.ndarray]:
    """Sample small patches near all 4 corners to capture solid or checkerboard AI backgrounds."""
    h, w, _ = arr.shape
    patch = max(4, min(20, min(h, w) // 20))
    samples = [
        arr[0:patch, 0:patch],
        arr[0:patch, w - patch : w],
        arr[h - patch : h, 0:patch],
        arr[h - patch : h, w - patch : w],
    ]
    pixels = np.concatenate([s.reshape(-1, 4) for s in samples], axis=0)
    opaque = pixels[pixels[:, 3] >= 128][:, :3]
    if len(opaque) == 0:
        return []

    # Cluster corner colors greedily within RGB distance 20 (handles 2-tone checkerboards too)
    clusters: list[tuple[np.ndarray, int]] = []
    # Quantize slightly to find dominant colors quickly
    q = (opaque // 8) * 8 + 4
    uniq, counts = np.unique(q, axis=0, return_counts=True)
    order = np.argsort(-counts)
    for idx in order[:12]:
        col = uniq[idx].astype(np.float32)
        cnt = int(counts[idx])
        merged = False
        for ci, (c_rgb, c_cnt) in enumerate(clusters):
            if np.linalg.norm(col - c_rgb) <= 22:
                new_cnt = c_cnt + cnt
                clusters[ci] = ((c_rgb * c_cnt + col * cnt) / new_cnt, new_cnt)
                merged = True
                break
        if not merged:
            clusters.append((col, cnt))

    total = len(opaque)
    bg_colors = [c_rgb for c_rgb, c_cnt in clusters if c_cnt / total >= 0.08]
    return bg_colors[:4]


def corner_flood_fill_remove_bg(arr: np.ndarray, tolerance: float = 32.0) -> np.ndarray:
    """
    Remove opaque solid/checkerboard matte backgrounds using tolerance-based BFS
    flood-fill from all 4 corners and border pixels matching corner bg colors.
    """
    h, w, _ = arr.shape
    out = arr.copy()
    alpha = out[:, :, 3]

    # Check whether corners are already transparent
    corner_alphas = [alpha[0, 0], alpha[0, w - 1], alpha[h - 1, 0], alpha[h - 1, w - 1]]
    bg_colors = detect_corner_bg_colors(out)
    if all(a < 128 for a in corner_alphas) and len(bg_colors) == 0:
        return out

    rgb = out[:, :, :3].astype(np.int32)
    tol_sq = tolerance * tolerance

    # Build fast boolean mask of pixels close to any detected corner bg color
    match_mask = np.zeros((h, w), dtype=bool)
    for col in bg_colors:
        c = col.astype(np.int32)
        diff = rgb - c
        dist_sq = np.sum(diff * diff, axis=2)
        match_mask |= dist_sq <= tol_sq

    # Also treat already-transparent pixels as traversable for flood fill
    traversable = match_mask | (alpha < 128)

    visited = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    # Seed from border pixels that match background
    for x in range(w):
        for y in (0, h - 1):
            if traversable[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if traversable[y, x] and not visited[y, x]:
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        out[cy, cx, 3] = 0
        if cy > 0 and not visited[cy - 1, cx] and traversable[cy - 1, cx]:
            visited[cy - 1, cx] = True
            q.append((cy - 1, cx))
        if cy + 1 < h and not visited[cy + 1, cx] and traversable[cy + 1, cx]:
            visited[cy + 1, cx] = True
            q.append((cy + 1, cx))
        if cx > 0 and not visited[cy, cx - 1] and traversable[cy, cx - 1]:
            visited[cy, cx - 1] = True
            q.append((cy, cx - 1))
        if cx + 1 < w and not visited[cy, cx + 1] and traversable[cy, cx + 1]:
            visited[cy, cx + 1] = True
            q.append((cy, cx + 1))

    return out


def erode_alpha_1px(mask: np.ndarray) -> np.ndarray:
    """Apply 1px 4-neighbor alpha erosion on high-res boolean mask to strip white halos."""
    h, w = mask.shape
    eroded = np.zeros_like(mask, dtype=bool)
    if h < 3 or w < 3:
        return mask.copy()
    eroded[1:-1, 1:-1] = (
        mask[1:-1, 1:-1]
        & mask[:-2, 1:-1]
        & mask[2:, 1:-1]
        & mask[1:-1, :-2]
        & mask[1:-1, 2:]
    )
    return eroded


def quantize_to_cozy_palette(arr: np.ndarray) -> np.ndarray:
    """Quantize opaque pixels to the exact 48-color cozy palette with ZERO dithering."""
    out = arr.copy()
    opaque_mask = out[:, :, 3] >= 128
    if not np.any(opaque_mask):
        out[:, :, 3] = 0
        return out

    rgb = out[:, :, :3][opaque_mask].astype(np.int32)  # (N, 3)
    # Euclidean squared distance in RGB space (int32 prevents 255^2 overflow!)
    diff = rgb[:, None, :] - PALETTE_RGB.astype(np.int32)[None, :, :]  # (N, 48, 3)
    dist_sq = np.sum(diff * diff, axis=2)
    nearest_idx = np.argmin(dist_sq, axis=1)
    out[:, :, :3][opaque_mask] = PALETTE_RGB[nearest_idx].astype(np.uint8)
    out[:, :, 3][opaque_mask] = 255
    out[:, :, 3][~opaque_mask] = 0
    return out


def draw_outer_outline(arr: np.ndarray, outline_rgba: tuple[int, int, int, int] = INK_RGBA) -> np.ndarray:
    """Draw a crisp 1px #1a1624 outer silhouette outline around opaque pixels."""
    h, w, _ = arr.shape
    opaque = arr[:, :, 3] >= 128
    neighbor_opaque = np.zeros((h, w), dtype=bool)
    if h > 1:
        neighbor_opaque[1:, :] |= opaque[:-1, :]
        neighbor_opaque[:-1, :] |= opaque[1:, :]
    if w > 1:
        neighbor_opaque[:, 1:] |= opaque[:, :-1]
        neighbor_opaque[:, :-1] |= opaque[:, 1:]

    outline_mask = neighbor_opaque & (~opaque)
    out = arr.copy()
    out[outline_mask] = outline_rgba
    return out


def process_smart_subject(
    src_path: Path,
    dst_path: Path,
    target_w: int,
    target_h: int,
    *,
    align_bottom_inside_outline: bool = True,
    add_outline: bool = True,
    tolerance: float = 32.0,
) -> Image.Image:
    """
    Smart Subject Pipeline:
      1. Load RGBA PNG
      2. Corner flood-fill bg removal if opaque/checkerboard/matte (RGB dist <= 32)
      3. Binary threshold alpha (< 128 -> 0) + 1px erosion on high-res mask
      4. Auto-trim via getbbox()
      5. Aspect-preserving BOX downscale into (target_w - 2, target_h - 2)
      6. Place on exact target_w x target_h canvas (animals feet flush at y = target_h - 2
         so the 1px outer outline lands flush on y = target_h - 1, i.e., y = 21)
      7. Binary alpha, quantize to 48-color palette (dither=NONE)
      8. Draw 1px #1a1624 outer silhouette outline
    """
    img = Image.open(src_path).convert("RGBA")
    arr = np.array(img, dtype=np.uint8)

    # Step 2: remove opaque / checkerboard AI matte background
    arr = corner_flood_fill_remove_bg(arr, tolerance=tolerance)

    # Step 2b: punch enclosed high-res white holes before downscaling (zero white halo bleed)
    raw_seeds = RAW_HOLE_SEEDS.get(src_path.stem)
    if raw_seeds:
        arr = punch_raw_white_holes(arr, raw_seeds)

    # Step 3: threshold alpha and erode 1px on high-res mask
    mask = arr[:, :, 3] >= 128
    # Only erode if subject is big enough that erosion won't erase it
    if mask.sum() > 400:
        # Erode slightly more if source is very high-res (>= 512px) to remove thick white AI halos
        eroded = erode_alpha_1px(mask)
        if max(arr.shape[:2]) >= 512 and eroded.sum() > 400:
            eroded = erode_alpha_1px(eroded)
        mask = eroded
    arr[:, :, 3] = np.where(mask, 255, 0).astype(np.uint8)
    # Zero RGB on transparent pixels so BOX resampling doesn't bleed background matte into edges
    arr[~mask, :3] = 0

    cleaned = Image.fromarray(arr, mode="RGBA")
    bbox = cleaned.getbbox()
    if bbox is None:
        raise ValueError(f"Subject became completely empty after background removal: {src_path}")

    trimmed = cleaned.crop(bbox)
    tw, th = trimmed.size

    # Step 5: fit into (target_w - 2, target_h - 2) preserving aspect ratio
    pad = 2 if add_outline else 0
    fit_w = max(1, target_w - pad)
    fit_h = max(1, target_h - pad)
    scale = min(fit_w / tw, fit_h / th)
    new_w = max(1, round(tw * scale))
    new_h = max(1, round(th * scale))

    # Premultiply alpha manually for clean BOX downscaling without dark/white fringe bleeding
    t_arr = np.array(trimmed, dtype=np.float32)
    a_norm = t_arr[:, :, 3:4] / 255.0
    t_arr[:, :, :3] *= a_norm
    premult = Image.fromarray(np.clip(t_arr, 0, 255).astype(np.uint8), mode="RGBA")
    resized = premult.resize((new_w, new_h), resample=Image.Resampling.BOX)
    r_arr = np.array(resized, dtype=np.float32)

    # Un-premultiply and binarize alpha (use 112 threshold so tiny 1px ears/feet stay crisp)
    r_alpha = r_arr[:, :, 3]
    r_opaque = r_alpha >= 112
    safe_a = np.maximum(r_alpha[:, :, None] / 255.0, 1e-4)
    r_rgb = np.clip(r_arr[:, :, :3] / safe_a, 0, 255).astype(np.uint8)
    r_out = np.zeros((new_h, new_w, 4), dtype=np.uint8)
    r_out[r_opaque, :3] = r_rgb[r_opaque]
    r_out[r_opaque, 3] = 255
    placed_sprite = Image.fromarray(r_out, mode="RGBA")

    # Step 6: place on exact target canvas
    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    offset_x = (target_w - new_w) // 2
    if align_bottom_inside_outline:
        # Feet inside outline sit at y = target_h - 2, outline bottom sits flush at y = target_h - 1 (21)
        offset_y = target_h - (1 if add_outline else 0) - new_h
    else:
        offset_y = (target_h - new_h) // 2
    offset_y = max(1 if add_outline else 0, offset_y)
    canvas.paste(placed_sprite, (offset_x, offset_y), placed_sprite)

    # Step 7: quantize to 48-color cozy palette (dither=NONE)
    c_arr = np.array(canvas, dtype=np.uint8)
    c_arr = quantize_to_cozy_palette(c_arr)

    # Step 8: 1px #1a1624 outer silhouette outline
    if add_outline:
        c_arr = draw_outer_outline(c_arr, INK_RGBA)

    # Step 9: reproducible 1px polish fixes (stray edge cleanup + crisp #1a1624 dot eyes)
    fixes = SPRITE_PIXEL_FIXES.get(src_path.stem)
    if fixes:
        for fx, fy, fhex in fixes:
            if 0 <= fy < target_h and 0 <= fx < target_w:
                c_arr[fy, fx, :] = (*hex_to_rgb(fhex), 255)

    # Step 10: punch enclosed interior white/matte holes (e.g. mug & teapot handles)
    hole_seeds = HANDLE_HOLE_SEEDS.get(src_path.stem)
    if hole_seeds:
        c_arr = punch_enclosed_holes(c_arr, hole_seeds)

    # Step 11: reproducible surgical alpha=0 cleanup for jagged inner outline teeth
    if src_path.stem == "shaved_ice_stand" and target_w == 36 and target_h == 24:
        for ax in (13, 15, 17, 19, 21):
            c_arr[8, ax] = (0, 0, 0, 0)

    result = Image.fromarray(c_arr, mode="RGBA")
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    result.save(dst_path, format="PNG")
    return result


def strip_navy_letterbox(img: Image.Image) -> Image.Image:
    """Remove top/bottom flat #141b2d dark navy framing bands from 16:9 room renders."""
    arr = np.array(img.convert("RGB"), dtype=np.int32)
    navy = np.array([0x14, 0x1B, 0x2D], dtype=np.int32)
    diff = np.sqrt(np.sum((arr - navy) ** 2, axis=2))
    active = np.where(np.mean(diff > 25, axis=1) > 0.5)[0]
    if len(active) < 50:
        return img
    y0, y1 = int(active[0]), int(active[-1])
    h, w, _ = arr.shape
    # Only strip if clear letterbox bands exist
    if (y1 - y0 + 1) < h * 0.8:
        pad_y = 4
        pad_x = 12
        return img.crop((pad_x, y0 + pad_y, w - pad_x, max(y0 + pad_y + 1, y1 - pad_y + 1)))
    return img


def process_room_background(
    src_path: Path,
    dst_path: Path,
    target_w: int = 180,
    target_h: int = 54,
    window_cutouts: list[tuple[int, int, int, int]] | None = None,
    auto_cyan_windows: bool = False,
) -> Image.Image:
    """
    Room Background Pipeline (180x54px):
      - Strip #141b2d letterbox bands if present (preserving full far-left elevator doorway)
      - BOX downscale to exact 180x54px
      - Quantize to shared 48-color palette (dither=NONE)
      - Stamp 2px dark wood/#1a1624 floorboard trim at y = 52..53
      - Punch transparent glass alpha = 0 for apartment windows (auto cyan-sky or explicit rects)
    """
    img = Image.open(src_path).convert("RGBA")
    img = strip_navy_letterbox(img)
    w, h = img.size

    # If the image doesn't have letterbox bands (e.g. a plain 16:9 room), center-crop to 10:3
    orig_h = Image.open(src_path).size[1]
    if h == orig_h:
        target_ratio = target_w / target_h  # 10/3
        cur_ratio = w / h
        if cur_ratio > target_ratio:
            crop_w = round(h * target_ratio)
            left = (w - crop_w) // 2
            img = img.crop((left, 0, left + crop_w, h))
        elif cur_ratio < target_ratio:
            crop_h = round(w / target_ratio)
            top = (h - crop_h) // 2
            img = img.crop((0, top, w, top + crop_h))

    resized = img.resize((target_w, target_h), resample=Image.Resampling.BOX)
    raw_rgb = np.array(resized, dtype=np.int32)[:, :, :3]
    arr = np.array(resized, dtype=np.uint8)
    arr[:, :, 3] = 255
    arr = quantize_to_cozy_palette(arr)

    # Stamp 2px dark wood / #1a1624 floorboard trim at y = 52..53
    arr[target_h - 2, :, :] = WOOD_TRIM_LIGHT
    arr[target_h - 1, :, :] = INK_RGBA

    # Apartment window glass cutout (alpha = 0 inside wooden frame)
    if auto_cyan_windows:
        # Detect bright cyan/sky window glass pixels strictly within the wall region
        sky = (
            (raw_rgb[:, :, 2] - raw_rgb[:, :, 0] > 30)
            & (raw_rgb[:, :, 2] > 150)
            & (raw_rgb[:, :, 1] > 140)
        )
        sky[:8, :] = False
        sky[target_h - 14 :, :] = False
        sky[:, :26] = False
        sky[:, target_w - 14 :] = False
        arr[sky, 3] = 0
        arr[sky, :3] = 0
        # Ensure clean 1px wood frame directly touching transparent glass?
        # Keep existing wood window frames and curtains intact around the transparent panes!
    elif window_cutouts:
        for wx, wy, ww, wh in window_cutouts:
            x0 = max(0, wx)
            y0 = max(0, wy)
            x1 = min(target_w, wx + ww)
            y1 = min(target_h - 2, wy + wh)
            if x1 - x0 <= 2 or y1 - y0 <= 2:
                continue
            arr[y0:y1, x0:x1, :] = WOOD_FRAME_RGBA
            arr[y0 + 1 : y1 - 1, x0 + 1 : x1 - 1, 3] = 0
            arr[y0 + 1 : y1 - 1, x0 + 1 : x1 - 1, :3] = 0

    result = Image.fromarray(arr, mode="RGBA")
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    result.save(dst_path, format="PNG")
    return result


def build_contact_sheet_2a(out_path: Path | None = None) -> Path:
    """
    Generate a clean 4x nearest-neighbor contact sheet displaying all 15 animal/VIP
    sprites (16x22px) + mission_portrait.png (24x24px) with crisp labels and checkerboard
    transparency preview so silhouettes, dot eyes, and outlines can be pinch-zoom inspected.
    """
    if out_path is None:
        out_path = OUT_DIR / "_contact_sheet_2a.png"

    items: list[tuple[str, Path, tuple[int, int]]] = []
    for name in ANIMAL_NAMES:
        p = OUT_DIR / "animals" / f"{name}.png"
        if p.exists():
            items.append((name, p, (16, 22)))
    portrait = OUT_DIR / "icons" / "mission_portrait.png"
    if portrait.exists():
        items.append(("mission_portrait", portrait, (24, 24)))

    scale = 4
    cols = 4
    rows = (len(items) + cols - 1) // cols
    cell_w = 132
    cell_h = 148
    pad = 16
    header_h = 46

    sheet_w = pad * 2 + cols * cell_w
    sheet_h = header_h + pad + rows * cell_h + pad
    sheet = Image.new("RGBA", (sheet_w, sheet_h), (*hex_to_rgb("#141b2d"), 255))
    draw = ImageDraw.Draw(sheet)

    font_path = REPO_ROOT / "public" / "assets" / "fonts" / "pixel.ttf"
    if font_path.exists():
        title_font = ImageFont.truetype(str(font_path), 14)
        label_font = ImageFont.truetype(str(font_path), 8)
    else:
        title_font = ImageFont.load_default()
        label_font = ImageFont.load_default()

    draw.text(
        (pad, 14),
        "HAPPY HIGH-RISE — STEP 2A CONTACT SHEET (4x NEAREST)",
        fill=(*hex_to_rgb("#f7c948"), 255),
        font=title_font,
    )
    draw.rectangle([0, header_h - 2, sheet_w, header_h - 1], fill=(*hex_to_rgb("#4da6ff"), 255))

    for idx, (name, path, (exp_w, exp_h)) in enumerate(items):
        row = idx // cols
        col = idx % cols
        x0 = pad + col * cell_w + 4
        y0 = header_h + pad + row * cell_h + 4
        box_w = cell_w - 8
        box_h = cell_h - 8

        # Card background
        draw.rectangle(
            [x0, y0, x0 + box_w, y0 + box_h],
            fill=(*hex_to_rgb("#242b40"), 255),
            outline=(*hex_to_rgb("#4da6ff"), 255),
            width=1,
        )

        # Light warm checkerboard backdrop behind 4x sprite to reveal transparency & dark outline
        spr = Image.open(path).convert("RGBA")
        sw, sh = spr.size
        big = spr.resize((sw * scale, sh * scale), resample=Image.Resampling.NEAREST)
        bw, bh = big.size

        cx = x0 + (box_w - bw) // 2
        cy = y0 + 16 + (96 - bh) // 2

        chk = 8
        for gy in range(0, bh + 8, chk):
            for gx in range(0, bw + 8, chk):
                c = hex_to_rgb("#efe5d1") if ((gx // chk + gy // chk) % 2 == 0) else hex_to_rgb("#d4cabf")
                rx0 = max(cx - 4, cx - 4 + gx)
                ry0 = max(cy - 4, cy - 4 + gy)
                rx1 = min(cx + bw + 4, cx - 4 + gx + chk)
                ry1 = min(cy + bh + 4, cy - 4 + gy + chk)
                if rx1 > rx0 and ry1 > ry0:
                    draw.rectangle([rx0, ry0, rx1, ry1], fill=(*c, 255))

        sheet.paste(big, (cx, cy), big)

        # Tiny 1x preview badge in top-right corner
        sheet.paste(spr, (x0 + box_w - sw - 6, y0 + 6), spr)

        # Label & exact pixel size
        dim_color = hex_to_rgb("#7bbd66") if (sw, sh) == (exp_w, exp_h) else hex_to_rgb("#d93848")
        display_name = name.replace("_", " ").upper()
        if len(display_name) > 16:
            display_name = display_name[:16]
        draw.text((x0 + 6, y0 + box_h - 24), display_name, fill=(*hex_to_rgb("#fff6e5"), 255), font=label_font)
        draw.text((x0 + 6, y0 + box_h - 13), f"{sw}x{sh}PX", fill=(*dim_color, 255), font=label_font)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, format="PNG")
    return out_path


def process_animals() -> list[tuple[str, tuple[int, int]]]:
    results: list[tuple[str, tuple[int, int]]] = []
    for name in ANIMAL_NAMES:
        src = RAW_DIR / "animals" / f"{name}.png"
        if not src.exists():
            print(f"[SKIP] Missing raw animal: {src}")
            continue
        dst = OUT_DIR / "animals" / f"{name}.png"
        img = process_smart_subject(
            src,
            dst,
            16,
            22,
            align_bottom_inside_outline=True,
            add_outline=True,
            tolerance=32.0,
        )
        print(f"[OK] {name}.png -> {img.size[0]}x{img.size[1]}px ({dst.relative_to(REPO_ROOT)})")
        results.append((name, img.size))
    return results


def process_portrait() -> tuple[int, int] | None:
    src = RAW_DIR / "icons" / "mission_portrait.png"
    if not src.exists():
        print(f"[SKIP] Missing raw portrait: {src}")
        return None
    dst = OUT_DIR / "icons" / "mission_portrait.png"
    img = process_smart_subject(
        src,
        dst,
        24,
        24,
        align_bottom_inside_outline=False,
        add_outline=True,
        tolerance=32.0,
    )
    print(f"[OK] mission_portrait.png -> {img.size[0]}x{img.size[1]}px ({dst.relative_to(REPO_ROOT)})")
    return img.size


PROP_SPECS: list[tuple[str, str, int, int, bool]] = [
    # (subdir, stem, target_w, target_h, align_bottom)
    ("elevator", "elevator_cab", 30, 46, False),
    ("decor", "poster_retro", 20, 18, False),
    ("decor", "wall_clock", 20, 18, False),
    ("decor", "hanging_vines", 20, 18, False),
    ("decor", "double_bed", 36, 24, True),
    ("decor", "tatami_futon", 36, 24, True),
    ("decor", "woven_rug", 36, 24, True),
    ("decor", "floor_lamp", 16, 26, True),
    ("decor", "monstera_plant", 16, 26, True),
    ("decor", "record_player", 16, 26, True),
    ("minigames", "coffee_cup", 48, 56, True),
    ("minigames", "teapot", 44, 32, False),
    ("minigames", "dirt_smudge", 24, 24, False),
    ("minigames", "crate_red", 24, 24, True),
    ("minigames", "crate_blue", 24, 24, True),
    ("minigames", "crate_gold", 24, 24, True),
]

FLOOR_NAMES_2B = [
    "floor_food",
    "floor_cargo_bay",
    "floor_lobby",
    "floor_apt_wood",
    "floor_apt_pastel",
    "floor_retail",
    "floor_recreation",
    "floor_service",
    "floor_entertainment",
]


def process_floors() -> None:
    floors_raw = RAW_DIR / "floors"
    if not floors_raw.exists():
        return
    for src in sorted(floors_raw.glob("*.png")):
        stem = src.stem
        dst = OUT_DIR / "floors" / src.name
        is_apt = stem in ("floor_apt_wood", "floor_apt_pastel")
        cutouts = None if is_apt else FLOOR_WINDOW_CUTOUTS.get(stem)
        img = process_room_background(
            src,
            dst,
            180,
            54,
            window_cutouts=cutouts,
            auto_cyan_windows=is_apt,
        )
        trans_px = int(np.sum(np.array(img)[:, :, 3] == 0))
        extra = f" (transparent window px: {trans_px})" if is_apt else ""
        print(f"[OK] {src.name} -> {img.size[0]}x{img.size[1]}px{extra} ({dst.relative_to(REPO_ROOT)})")


def process_props() -> None:
    for subdir, stem, tw, th, align_bottom in PROP_SPECS:
        src = RAW_DIR / subdir / f"{stem}.png"
        if not src.exists():
            print(f"[SKIP] Missing raw prop: {src}")
            continue
        dst = OUT_DIR / subdir / f"{stem}.png"
        img = process_smart_subject(
            src,
            dst,
            tw,
            th,
            align_bottom_inside_outline=align_bottom,
            add_outline=True,
            tolerance=32.0,
        )
        print(f"[OK] {subdir}/{stem}.png -> {img.size[0]}x{img.size[1]}px")


def _draw_checkerboard(sheet: Image.Image, x: int, y: int, w: int, h: int, chk: int = 6) -> None:
    d = ImageDraw.Draw(sheet)
    c1 = (*hex_to_rgb("#efe5d1"), 255)
    c2 = (*hex_to_rgb("#c8bdb2"), 255)
    for gy in range(0, h, chk):
        for gx in range(0, w, chk):
            c = c1 if ((gx // chk + gy // chk) % 2 == 0) else c2
            d.rectangle([x + gx, y + gy, x + min(w, gx + chk) - 1, y + min(h, gy + chk) - 1], fill=c)


def _draw_bitmap_sample(sheet: Image.Image, draw: ImageDraw.ImageDraw, x: int, y: int, text: str, tint: tuple[int, int, int]) -> None:
    import json
    atlas_p = REPO_ROOT / "public" / "assets" / "fonts" / "pixel_font_atlas.png"
    meta_p = REPO_ROOT / "public" / "assets" / "fonts" / "pixel_font_metrics.json"
    if not (atlas_p.exists() and meta_p.exists()):
        return
    atlas = Image.open(atlas_p).convert("RGBA")
    meta = json.loads(meta_p.read_text(encoding="utf-8"))
    glyphs = meta["glyphs"]
    cx = x
    scale = 2
    for ch in text:
        g = glyphs.get(ch)
        if not g:
            cx += 6 * scale
            continue
        if g["w"] > 0 and g["h"] > 0:
            crop = atlas.crop((g["x"], g["y"], g["x"] + g["w"], g["y"] + g["h"]))
            arr = np.array(crop, dtype=np.uint8)
            mask = arr[:, :, 3] >= 128
            arr[mask, 0], arr[mask, 1], arr[mask, 2] = tint
            tinted = Image.fromarray(arr, mode="RGBA").resize(
                (g["w"] * scale, g["h"] * scale), resample=Image.Resampling.NEAREST
            )
            sheet.paste(tinted, (cx + g["ox"] * scale, y + g["oy"] * scale), tinted)
        cx += g["advance"] * scale


def build_contact_sheet_2b(out_path: Path | None = None) -> Path:
    """
    Generate public/assets/sprites/_contact_sheet.png displaying:
      - All 9 rooms (2x = 360x108px over checkerboard so transparent apt windows are obvious)
      - Floor scaffolding (2x = 360x108px)
      - Elevator cab, shaft segment, up/down arrows, and all Step 2B props (with pending slots labeled)
      - All 8 UI 9-slices (2x), 5 hats (4x), 23 icons (3x), and 1-bit bitmap font EN/ES/FR sample
    """
    if out_path is None:
        out_path = OUT_DIR / "_contact_sheet.png"

    sheet_w = 1140
    sheet_h = 1130
    pad = 16
    sheet = Image.new("RGBA", (sheet_w, sheet_h), (*hex_to_rgb("#141b2d"), 255))
    draw = ImageDraw.Draw(sheet)

    font_path = REPO_ROOT / "public" / "assets" / "fonts" / "pixel.ttf"
    title_font = ImageFont.truetype(str(font_path), 16) if font_path.exists() else ImageFont.load_default()
    sec_font = ImageFont.truetype(str(font_path), 10) if font_path.exists() else ImageFont.load_default()
    lbl_font = ImageFont.truetype(str(font_path), 8) if font_path.exists() else ImageFont.load_default()

    gold = (*hex_to_rgb("#f7c948"), 255)
    cyan = (*hex_to_rgb("#4da6ff"), 255)
    cream = (*hex_to_rgb("#fff6e5"), 255)
    green = (*hex_to_rgb("#7bbd66"), 255)
    amber = (*hex_to_rgb("#f5a95d"), 255)
    card_bg = (*hex_to_rgb("#20273b"), 255)

    draw.text((pad, 12), "HAPPY HIGH-RISE — STEP 2B CONTACT SHEET", fill=gold, font=title_font)
    draw.rectangle([0, 38, sheet_w, 39], fill=cyan)

    # 1. Rooms (3 cols x 3 rows + scaffolding on row 4 col 1)
    y_cur = 50
    draw.text((pad, y_cur), "ROOMS (180x54PX @ 2X — CHECKERBOARD REVEALS TRANSPARENT APARTMENT WINDOWS)", fill=cyan, font=sec_font)
    y_cur += 16
    cols = 3
    rw, rh = 360, 108
    for idx, name in enumerate(FLOOR_NAMES_2B + ["floor_scaffolding"]):
        r = idx // cols
        c = idx % cols
        x0 = pad + c * (rw + 14)
        y0 = y_cur + r * (rh + 26)
        _draw_checkerboard(sheet, x0, y0, rw, rh, chk=6)
        p = OUT_DIR / "floors" / f"{name}.png"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            big = im.resize((rw, rh), resample=Image.Resampling.NEAREST)
            sheet.paste(big, (x0, y0), big)
            trans = int(np.sum(np.array(im)[:, :, 3] == 0))
            meta_txt = f"{im.size[0]}x{im.size[1]}PX" + (f" ({trans} TRANSP PX)" if trans > 0 else "")
            draw.rectangle([x0, y0, x0 + rw - 1, y0 + rh - 1], outline=cyan)
            draw.text((x0 + 2, y0 + rh + 3), f"{name.upper()} — {meta_txt}", fill=cream, font=lbl_font)
        else:
            draw.rectangle([x0, y0, x0 + rw - 1, y0 + rh - 1], fill=card_bg, outline=amber)
            draw.text((x0 + 8, y0 + 48), f"PENDING: {name}", fill=amber, font=sec_font)

    # 2. Elevator & Props section (beside scaffolding on row 4 cols 2-3 + dedicated props strip below)
    # Row 4 col 2-3: Elevator shaft + cab + arrows + 2 ready decor props
    ex0 = pad + (rw + 14)
    ey0 = y_cur + 3 * (rh + 26)
    draw.rectangle([ex0, ey0, ex0 + rw * 2 + 13, ey0 + rh + 16], fill=card_bg, outline=cyan)
    draw.text((ex0 + 8, ey0 + 4), "ELEVATOR (SHAFT 36x68, CAB 30x46, ARROWS 32x32 @ 1.5x-2x)", fill=cyan, font=lbl_font)
    px_cur = ex0 + 14
    for rel, sc, lbl in [
        ("elevator/shaft_segment.png", 1, "SHAFT 36x68"),
        ("elevator/elevator_cab.png", 2, "CAB 30x46"),
        ("elevator/arrow_up.png", 2, "UP 32x32"),
        ("elevator/arrow_down.png", 2, "DOWN 32x32"),
    ]:
        p = OUT_DIR / rel
        if p.exists():
            im = Image.open(p).convert("RGBA")
            bw, bh = im.size[0] * sc, im.size[1] * sc
            _draw_checkerboard(sheet, px_cur, ey0 + 18, bw, bh, chk=6)
            big = im.resize((bw, bh), resample=Image.Resampling.NEAREST)
            sheet.paste(big, (px_cur, ey0 + 18), big)
            draw.text((px_cur, ey0 + 18 + bh + 3), lbl, fill=cream, font=lbl_font)
            px_cur += max(bw, 76) + 20

    # 3. Props Strip (Decor + Minigames — showing ready + pending clearly)
    y_cur = ey0 + rh + 30
    draw.text((pad, y_cur), "DECOR & MINIGAME PROPS (2x NEAREST — READY VS PENDING QUOTA)", fill=cyan, font=sec_font)
    y_cur += 16
    prop_card_w = 132
    prop_card_h = 84
    p_cols = 8
    prop_items = [s for s in PROP_SPECS if s[1] != "elevator_cab"]
    for idx, (subdir, stem, tw, th, _ab) in enumerate(prop_items):
        r = idx // p_cols
        c = idx % p_cols
        x0 = pad + c * (prop_card_w + 6)
        y0 = y_cur + r * (prop_card_h + 6)
        p = OUT_DIR / subdir / f"{stem}.png"
        draw.rectangle([x0, y0, x0 + prop_card_w, y0 + prop_card_h], fill=card_bg, outline=green if p.exists() else amber)
        if p.exists():
            im = Image.open(p).convert("RGBA")
            sc = 2 if max(im.size) <= 28 else 1
            bw, bh = im.size[0] * sc, im.size[1] * sc
            cx = x0 + (prop_card_w - bw) // 2
            cy = y0 + 8 + (48 - bh) // 2
            _draw_checkerboard(sheet, cx, cy, bw, bh, chk=4)
            big = im.resize((bw, bh), resample=Image.Resampling.NEAREST)
            sheet.paste(big, (cx, cy), big)
            draw.text((x0 + 4, y0 + 62), stem.upper()[:16], fill=cream, font=lbl_font)
            draw.text((x0 + 4, y0 + 72), f"{im.size[0]}x{im.size[1]}PX", fill=green, font=lbl_font)
        else:
            draw.text((x0 + 6, y0 + 24), "PENDING QUOTA", fill=amber, font=lbl_font)
            draw.text((x0 + 4, y0 + 62), stem.upper()[:16], fill=cream, font=lbl_font)
            draw.text((x0 + 4, y0 + 72), f"{tw}x{th}PX", fill=amber, font=lbl_font)

    # 4. UI 9-Slices & Hats row
    y_cur += 2 * (prop_card_h + 6) + 12
    draw.text((pad, y_cur), "UI 9-SLICES (16x16PX @ 2x)  &  COSMETIC HATS (14x10PX @ 3x)", fill=cyan, font=sec_font)
    y_cur += 16
    ux = pad
    ui_names = [
        "panel_hud_bar", "btn_blue_tile", "btn_green", "btn_gold_frame",
        "btn_yellow_action", "btn_red_x", "panel_purple_modal", "speech_bubble",
    ]
    for name in ui_names:
        p = OUT_DIR / "ui" / f"{name}.png"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            big = im.resize((44, 44), resample=Image.Resampling.NEAREST)
            _draw_checkerboard(sheet, ux, y_cur, 44, 44, chk=4)
            sheet.paste(big, (ux, y_cur), big)
            draw.text((ux, y_cur + 47), name.replace("panel_", "").replace("btn_", "").upper()[:9], fill=cream, font=lbl_font)
        ux += 74

    ux += 24
    for name in ["hat_chef", "hat_beanie", "hat_leaf", "hat_crown", "hat_beret"]:
        p = OUT_DIR / "hats" / f"{name}.png"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            big = im.resize((im.size[0] * 3, im.size[1] * 3), resample=Image.Resampling.NEAREST)
            _draw_checkerboard(sheet, ux, y_cur + 6, big.width, big.height, chk=4)
            sheet.paste(big, (ux, y_cur + 6), big)
            draw.text((ux, y_cur + 47), name.replace("hat_", "").upper(), fill=cream, font=lbl_font)
        ux += 78

    # 5. Icons row (all 23 Step 2B icons @ 2x)
    y_cur += 68
    draw.text((pad, y_cur), "ICONS (12x12PX, UMBRELLA 14x10, NEWS 16x10 @ 2x)", fill=cyan, font=sec_font)
    y_cur += 16
    icon_names = [
        "coin", "crystal", "person", "building", "menu_x", "alert_excl",
        "stock_box", "hammer", "vip_crown", "elev_arrows", "heart_pink", "red_x",
        "stock_pip_lit", "silhouette_filled", "silhouette_empty", "controller",
        "keyhole", "wrench", "camera", "magnifying_glass", "raindrop",
        "umbrella_tiny", "news_badge",
    ]
    ix = pad
    iy = y_cur
    for name in icon_names:
        p = OUT_DIR / "icons" / f"{name}.png"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            bw, bh = im.size[0] * 2, im.size[1] * 2
            _draw_checkerboard(sheet, ix, iy, bw, bh, chk=4)
            big = im.resize((bw, bh), resample=Image.Resampling.NEAREST)
            sheet.paste(big, (ix, iy), big)
            draw.text((ix, iy + 27), name[:6].upper(), fill=cream, font=lbl_font)
        ix += 47
        if ix > sheet_w - 60:
            ix = pad
            iy += 42

    # 6. 1-Bit Bitmap Font Atlas sample
    y_cur = iy + 48
    draw.rectangle([pad, y_cur, sheet_w - pad, y_cur + 58], fill=card_bg, outline=gold)
    draw.text((pad + 8, y_cur + 6), "1-BIT BITMAP FONT ATLAS SAMPLE (ASCII 32..126 + EN/ES/FR LATIN-1 EXTENDED):", fill=gold, font=lbl_font)
    _draw_bitmap_sample(sheet, draw, pad + 8, y_cur + 20, "Happy High-Rise! EN/ES/FR: ¡Café! ¿Niño? Crème brûlée — ÁÉÍÓÚÜÑáéíóúüñ", hex_to_rgb("#fff6e5"))
    _draw_bitmap_sample(sheet, draw, pad + 8, y_cur + 38, "ÀÂÇÈÊËÎÏÔÙÛ àâçèêëîïôùû  12,345 Coins  1.00aa  CLOSED / STOCK!", hex_to_rgb("#7ed1c8"))

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, format="PNG")
    return out_path


# Step 12 v1.5 Rooftop & Sub-level specifications
ROOFTOP_PROP_SPECS: list[tuple[str, int, int, bool, float]] = [
    ("roof_lights", 160, 20, False, 24.0),
    ("roof_telescope", 20, 24, True, 32.0),
    ("roof_koi_fountain", 34, 22, True, 32.0),
    ("roof_greenhouse", 44, 32, True, 28.0),
]

SUBLEVEL_CROPS: dict[str, tuple[int, int, int, int]] = {
    "sub_subway": (0, 120, 1344, 665),
    "sub_hotspring": (95, 118, 1250, 625),
    "sub_jazz": (32, 238, 1312, 620),
    "sub_vault": (60, 118, 1284, 712),
}


def process_rooftop_terrace(src_path: Path, dst_path: Path) -> Image.Image:
    """
    Process 180x54px rooftop_terrace.png with transparent upper sky (alpha = 0)
    so the live SkyWeatherSystem shows straight through behind the terrace!
    """
    img = Image.open(src_path).convert("RGBA")
    # Keep upper pure-white sky (~30% of height) and trim sub-deck brick stub below y=706
    cropped = img.crop((20, 320, 1324, 706))
    resized = cropped.resize((180, 54), resample=Image.Resampling.BOX)
    arr = np.array(resized, dtype=np.uint8)
    arr[:, :, 3] = 255

    # BFS flood-fill connected near-white sky starting from top row & upper corners
    h, w, _ = arr.shape
    visited = np.zeros((h, w), dtype=bool)
    sky_mask = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    def is_sky_white(y: int, x: int) -> bool:
        r, g, b = int(arr[y, x, 0]), int(arr[y, x, 1]), int(arr[y, x, 2])
        return r >= 232 and g >= 230 and b >= 225 and (max(r, g, b) - min(r, g, b)) <= 22

    for x in range(w):
        if is_sky_white(0, x):
            visited[0, x] = True
            q.append((0, x))
    for y in range(min(30, h)):
        for x in (0, w - 1):
            if not visited[y, x] and is_sky_white(y, x):
                visited[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        sky_mask[cy, cx] = True
        for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
            ny, nx = cy + dy, cx + dx
            if 0 <= ny < h and 0 <= nx < w and not visited[ny, nx] and is_sky_white(ny, nx):
                visited[ny, nx] = True
                q.append((ny, nx))

    arr[sky_mask] = (0, 0, 0, 0)
    arr = quantize_to_cozy_palette(arr)

    # Stamp clean 2px wood / #1a1624 bottom cornice trim at y=52..53
    arr[52, :, :] = WOOD_TRIM_LIGHT
    arr[53, :, :] = INK_RGBA

    result = Image.fromarray(arr, mode="RGBA")
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    result.save(dst_path, format="PNG")
    return result


def process_rooftop() -> None:
    terrace_src = RAW_DIR / "rooftop" / "rooftop_terrace.png"
    if terrace_src.exists():
        dst = OUT_DIR / "rooftop" / "rooftop_terrace.png"
        im = process_rooftop_terrace(terrace_src, dst)
        trans_px = int(np.sum(np.array(im)[:, :, 3] == 0))
        pct = 100.0 * trans_px / (180 * 54)
        print(f"[OK] rooftop/rooftop_terrace.png -> {im.size[0]}x{im.size[1]}px (transparent sky: {trans_px} px / {pct:.1f}%)")
    else:
        print(f"[SKIP] Missing raw rooftop_terrace: {terrace_src}")

    for stem, tw, th, align_bottom, tol in ROOFTOP_PROP_SPECS:
        src = RAW_DIR / "rooftop" / f"{stem}.png"
        if not src.exists():
            print(f"[SKIP] Missing raw rooftop prop: {src}")
            continue
        dst = OUT_DIR / "rooftop" / f"{stem}.png"
        if stem == "roof_lights":
            # Keep glowing warm bulbs crisp without eating soft yellow halos too aggressively
            im = process_smart_subject(
                src,
                dst,
                tw,
                th,
                align_bottom_inside_outline=False,
                add_outline=True,
                tolerance=20.0,
            )
        else:
            im = process_smart_subject(
                src,
                dst,
                tw,
                th,
                align_bottom_inside_outline=align_bottom,
                add_outline=True,
                tolerance=tol,
            )
        trans_px = int(np.sum(np.array(im)[:, :, 3] == 0))
        print(f"[OK] rooftop/{stem}.png -> {im.size[0]}x{im.size[1]}px (trans: {trans_px})")


def process_sublevels() -> None:
    sub_raw = RAW_DIR / "sublevels"
    if not sub_raw.exists():
        return
    for stem, crop_box in SUBLEVEL_CROPS.items():
        src = sub_raw / f"{stem}.png"
        if not src.exists():
            print(f"[SKIP] Missing raw sublevel: {src}")
            continue
        img = Image.open(src).convert("RGBA").crop(crop_box)
        resized = img.resize((180, 54), resample=Image.Resampling.BOX)
        arr = np.array(resized, dtype=np.uint8)
        arr[:, :, 3] = 255
        arr = quantize_to_cozy_palette(arr)
        # Stamp 2px dark wood / #1a1624 floorboard trim at y = 52..53
        arr[52, :, :] = WOOD_TRIM_LIGHT
        arr[53, :, :] = INK_RGBA
        dst = OUT_DIR / "sublevels" / f"{stem}.png"
        dst.parent.mkdir(parents=True, exist_ok=True)
        out = Image.fromarray(arr, mode="RGBA")
        out.save(dst, format="PNG")
        print(f"[OK] sublevels/{stem}.png -> {out.size[0]}x{out.size[1]}px")


def build_contact_sheet_v15(out_path: Path | None = None) -> Path:
    """
    Generate public/assets/sprites/_contact_sheet_v15.png in Happy High-Rise's cozy
    walnut/oak + cream parchment aesthetic showing:
      - rooftop_terrace.png (2x over checkerboard + composite Night/Golden sky preview)
      - All 4 transparent rooftop props (2x-4x)
      - All 4 underground sub-level backgrounds (2x = 360x108px)
      - All 13 social UI sprites (3 Problem Bubbles, 5 Pocket Items, 5 Snacks @ 4x)
    """
    if out_path is None:
        out_path = OUT_DIR / "_contact_sheet_v15.png"

    sheet_w = 1040
    sheet_h = 840
    pad = 18
    sheet = Image.new("RGBA", (sheet_w, sheet_h), (*hex_to_rgb("#3d251b"), 255))
    draw = ImageDraw.Draw(sheet)

    font_path = REPO_ROOT / "public" / "assets" / "fonts" / "pixel.ttf"
    title_font = ImageFont.truetype(str(font_path), 16) if font_path.exists() else ImageFont.load_default()
    sec_font = ImageFont.truetype(str(font_path), 10) if font_path.exists() else ImageFont.load_default()
    lbl_font = ImageFont.truetype(str(font_path), 8) if font_path.exists() else ImageFont.load_default()

    oak = (*hex_to_rgb("#824e32"), 255)
    cream = (*hex_to_rgb("#fff6e5"), 255)
    parchment = (*hex_to_rgb("#efe5d1"), 255)
    honey = (*hex_to_rgb("#f7c948"), 255)
    sage = (*hex_to_rgb("#7bbd66"), 255)
    ink = INK_RGBA

    draw.rectangle([0, 0, sheet_w - 1, 44], fill=(*hex_to_rgb("#5c3624"), 255))
    draw.rectangle([0, 44, sheet_w - 1, 46], fill=honey)
    draw.text((pad, 13), "HAPPY HIGH-RISE — STEP 12 / V1.5 ASSET CONTACT SHEET", fill=honey, font=title_font)

    # 1. Rooftop Terrace (checkerboard + live Night sky composite preview)
    y_cur = 58
    draw.text((pad, y_cur), "ROOFTOP TERRACE (180x54PX @ 2X) — CHECKERBOARD & LIVE SKY COMPOSITE", fill=honey, font=sec_font)
    y_cur += 16

    terrace_p = OUT_DIR / "rooftop" / "rooftop_terrace.png"
    rw, rh = 360, 108
    if terrace_p.exists():
        tim = Image.open(terrace_p).convert("RGBA")
        trans_px = int(np.sum(np.array(tim)[:, :, 3] == 0))
        tbig = tim.resize((rw, rh), resample=Image.Resampling.NEAREST)

        # Left: checkerboard proof of transparent upper sky
        _draw_checkerboard(sheet, pad, y_cur, rw, rh, chk=6)
        sheet.paste(tbig, (pad, y_cur), tbig)
        draw.rectangle([pad, y_cur, pad + rw - 1, y_cur + rh - 1], outline=oak, width=2)
        draw.text((pad, y_cur + rh + 4), f"ROOFTOP_TERRACE.PNG — 180x54PX ({trans_px} TRANSPARENT SKY PX)", fill=parchment, font=lbl_font)

        # Right: composite preview over cozy Night/Golden sky + all 4 unlocked rooftop props!
        cx0 = pad + rw + 24
        # 4-band cozy Golden-to-Night sky
        sky_bands = ["#232c52", "#452766", "#9c2f3b", "#e37c3b"]
        for bi, col in enumerate(sky_bands):
            draw.rectangle([cx0, y_cur + bi * 27, cx0 + rw - 1, y_cur + (bi + 1) * 27 - 1], fill=(*hex_to_rgb(col), 255))
        # Twinkling stars
        for sx, sy in [(28, 14), (72, 22), (138, 10), (210, 18), (296, 12), (332, 26), (176, 30)]:
            draw.rectangle([cx0 + sx, y_cur + sy, cx0 + sx + 2, y_cur + sy + 2], fill=cream)
        sheet.paste(tbig, (cx0, y_cur), tbig)
        # Layer 4 props at cozy terrace spots
        for p_name, px, py_bottom in [
            ("roof_lights", 20, 44),
            ("roof_telescope", 104, 88),
            ("roof_koi_fountain", 172, 92),
            ("roof_greenhouse", 252, 92),
        ]:
            pp = OUT_DIR / "rooftop" / f"{p_name}.png"
            if pp.exists():
                pim = Image.open(pp).convert("RGBA")
                pbig = pim.resize((pim.width * 2, pim.height * 2), resample=Image.Resampling.NEAREST)
                py = y_cur + (py_bottom - pbig.height if p_name != "roof_lights" else 8)
                sheet.paste(pbig, (cx0 + px, py), pbig)
        draw.rectangle([cx0, y_cur, cx0 + rw - 1, y_cur + rh - 1], outline=honey, width=2)
        draw.text((cx0, y_cur + rh + 4), "COMPOSITE PREVIEW: TERRACE + 4 PROPS OVER LIVE SKY", fill=honey, font=lbl_font)

    # 2. Individual Rooftop Props (2x)
    y_cur += rh + 28
    draw.text((pad, y_cur), "ROOFTOP PROPS (TRANSPARENT, 2X NEAREST)", fill=honey, font=sec_font)
    y_cur += 16
    px = pad
    for stem, tw, th, _ab, _tol in ROOFTOP_PROP_SPECS:
        p = OUT_DIR / "rooftop" / f"{stem}.png"
        card_w = max(140, tw * 2 + 28)
        card_h = 92
        draw.rectangle([px, y_cur, px + card_w, y_cur + card_h], fill=(*hex_to_rgb("#2f2738"), 255), outline=oak, width=2)
        if p.exists():
            im = Image.open(p).convert("RGBA")
            sc = 2 if im.width <= 160 else 1
            big = im.resize((im.width * sc, im.height * sc), resample=Image.Resampling.NEAREST)
            bx = px + (card_w - big.width) // 2
            by = y_cur + 8 + (56 - big.height) // 2
            _draw_checkerboard(sheet, bx, by, big.width, big.height, chk=4)
            sheet.paste(big, (bx, by), big)
            draw.text((px + 8, y_cur + 68), stem.upper(), fill=cream, font=lbl_font)
            draw.text((px + 8, y_cur + 79), f"{im.width}x{im.height}PX", fill=sage, font=lbl_font)
        px += card_w + 14

    # 3. Underground Sub-Level Backgrounds (2x = 360x108px, 2x2 grid)
    y_cur += 108
    draw.text((pad, y_cur), "UNDERGROUND SUB-LEVELS (180x54PX @ 2X, 2PX FLOORBOARD TRIM)", fill=honey, font=sec_font)
    y_cur += 16
    for idx, stem in enumerate(["sub_subway", "sub_hotspring", "sub_jazz", "sub_vault"]):
        r = idx // 2
        c = idx % 2
        x0 = pad + c * (rw + 24)
        y0 = y_cur + r * (rh + 26)
        p = OUT_DIR / "sublevels" / f"{stem}.png"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            big = im.resize((rw, rh), resample=Image.Resampling.NEAREST)
            sheet.paste(big, (x0, y0), big)
            draw.rectangle([x0, y0, x0 + rw - 1, y0 + rh - 1], outline=oak, width=2)
            draw.text((x0, y0 + rh + 4), f"{stem.upper()}.PNG — {im.width}x{im.height}PX", fill=parchment, font=lbl_font)

    # 4. Social UI Sprites (Problem Bubbles, Pocket Items, Snacks @ 4x)
    y_cur += 2 * (rh + 26) + 12
    draw.text((pad, y_cur), "SOCIAL UI SPRITES (BUBBLES 12x12, POCKET ITEMS 10x10, SNACKS 12x12 @ 4X)", fill=honey, font=sec_font)
    y_cur += 18
    social_items = [
        ("bubble_orange", "12x12"),
        ("bubble_blue", "12x12"),
        ("bubble_pink", "12x12"),
        ("item_skateboard", "10x10"),
        ("item_comic", "10x10"),
        ("item_harmonica", "10x10"),
        ("item_handheld", "10x10"),
        ("item_sketchbook", "10x10"),
        ("snack_latte", "12x12"),
        ("snack_ramen", "12x12"),
        ("snack_donut", "12x12"),
        ("snack_matcha", "12x12"),
        ("snack_berry_tart", "12x12"),
    ]
    sc_w = 72
    sc_h = 84
    sx = pad
    sy = y_cur
    for stem, dim in social_items:
        if sx + sc_w > sheet_w - pad:
            sx = pad
            sy += sc_h + 10
        draw.rectangle([sx, sy, sx + sc_w, sy + sc_h], fill=(*hex_to_rgb("#efe5d1"), 255), outline=ink, width=2)
        p = OUT_DIR / "social" / f"{stem}.png"
        if p.exists():
            im = Image.open(p).convert("RGBA")
            big = im.resize((im.width * 4, im.height * 4), resample=Image.Resampling.NEAREST)
            bx = sx + (sc_w - big.width) // 2
            by = sy + 6 + (50 - big.height) // 2
            _draw_checkerboard(sheet, bx, by, big.width, big.height, chk=4)
            sheet.paste(big, (bx, by), big)
            short = stem.replace("bubble_", "B:").replace("item_", "I:").replace("snack_", "S:")
            draw.text((sx + 5, sy + 60), short[:10].upper(), fill=ink, font=lbl_font)
            draw.text((sx + 5, sy + 71), dim.upper(), fill=(*hex_to_rgb("#5c3624"), 255), font=lbl_font)
        sx += sc_w + 5

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, format="PNG")
    return out_path


SEASONAL_DECOR_SPECS: list[tuple[str, str, int, int, bool, str]] = [
    # (subdir, stem, target_w, target_h, align_bottom, label)
    ("decor", "sakura_bonsai", 16, 26, True, "Spring (accent)"),
    ("decor", "petal_garland", 20, 18, False, "Spring (wall)"),
    ("decor", "paper_lantern_string", 20, 18, False, "Summer (wall)"),
    ("decor", "shaved_ice_stand", 36, 24, True, "Summer (floor)"),
    ("decor", "pumpkin_stack", 36, 24, True, "Autumn (floor)"),
    ("decor", "harvest_wreath", 20, 18, False, "Autumn (wall)"),
    ("decor", "mini_pine_tree", 16, 26, True, "Winter (accent)"),
    ("decor", "cocoa_mug_display", 36, 24, True, "Winter (floor)"),
]


def process_seasonal() -> None:
    for subdir, stem, tw, th, align_bottom, _label in SEASONAL_DECOR_SPECS:
        src = RAW_DIR / subdir / f"{stem}.png"
        if not src.exists():
            print(f"[SKIP] Missing raw seasonal decor: {src}")
            continue
        dst = OUT_DIR / subdir / f"{stem}.png"
        img = process_smart_subject(
            src,
            dst,
            tw,
            th,
            align_bottom_inside_outline=align_bottom,
            add_outline=True,
            tolerance=32.0,
        )
        arr = np.array(img)
        trans_px = int(np.sum(arr[:, :, 3] == 0))
        print(
            f"[OK] {stem}.png -> {img.size[0]}x{img.size[1]}px "
            f"(alpha=0 px: {trans_px}) ({dst.relative_to(REPO_ROOT)})"
        )


def build_contact_sheet_v2_seasonal(out_path: Path | None = None) -> Path:
    if out_path is None:
        out_path = OUT_DIR / "_contact_sheet_v2_seasonal.png"

    cols, rows = 4, 2
    cell_w, cell_h, pad = 228, 182, 16
    width = cols * cell_w + pad * 2
    height = rows * cell_h + 64 + pad

    sheet = Image.new("RGBA", (width, height), (*hex_to_rgb("#f5ebd6"), 255))
    draw = ImageDraw.Draw(sheet)
    ink = (*hex_to_rgb("#2b1b12"), 255)
    muted = (*hex_to_rgb("#664a34"), 255)
    oak = (*hex_to_rgb("#7a4b2a"), 255)
    card_bg = (*hex_to_rgb("#ede0c4"), 255)

    draw.text((pad, 14), "Happy High-Rise v2.0 - Step 17 Seasonal Decor (1x & 4x)", fill=ink)
    draw.text((pad, 34), "Processed via process_pixel_assets.py | Checkerboard = alpha=0", fill=muted)

    for idx, (subdir, stem, tw, th, _ab, label) in enumerate(SEASONAL_DECOR_SPECS):
        r, c = divmod(idx, cols)
        cx = pad + c * cell_w
        cy = 60 + r * cell_h
        draw.rectangle([cx + 4, cy + 4, cx + cell_w - 6, cy + cell_h - 6], fill=card_bg, outline=oak, width=2)

        box_x, box_y, box_w, box_h = cx + 14, cy + 14, cell_w - 28, 122
        _draw_checkerboard(sheet, box_x, box_y, box_w, box_h, chk=8)

        sprite_path = OUT_DIR / subdir / f"{stem}.png"
        if sprite_path.exists():
            im = Image.open(sprite_path).convert("RGBA")
            sw, sh = im.size
            scale = 4 if (sw * 4 <= box_w - 16 and sh * 4 <= box_h - 10) else 3
            big = im.resize((sw * scale, sh * scale), Image.Resampling.NEAREST)
            bx = box_x + (box_w - big.width) // 2 - 12
            by = box_y + (box_h - big.height) // 2
            sheet.alpha_composite(big, (max(box_x, bx), max(box_y, by)))
            sheet.alpha_composite(im, (box_x + box_w - sw - 6, box_y + box_h - sh - 6))
            trans_px = int(np.sum(np.array(im)[:, :, 3] == 0))
            draw.text((cx + 14, cy + 142), f"{stem} ({sw}x{sh})", fill=ink)
            draw.text((cx + 14, cy + 157), f"{label} | a=0:{trans_px}", fill=muted)
        else:
            draw.text((cx + 14, cy + 142), f"MISSING: {stem}", fill=oak)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, format="PNG")
    return out_path


def main() -> None:
    parser = argparse.ArgumentParser(description="Happy High-Rise 48-color pixel asset unifier")
    parser.add_argument(
        "--only",
        choices=["animals", "portrait", "floors", "props", "rooftop", "sublevels", "v15", "seasonal"],
        help="Process one group",
    )
    parser.add_argument("--all", action="store_true", help="Process all available raw asset groups")
    parser.add_argument("--contact-sheet-2a", action="store_true", help="Generate _contact_sheet_2a.png")
    parser.add_argument("--contact-sheet", action="store_true", help="Generate Step 2B _contact_sheet.png")
    parser.add_argument("--contact-sheet-v15", action="store_true", help="Generate Step 12 _contact_sheet_v15.png")
    parser.add_argument(
        "--contact-sheet-v2-seasonal",
        action="store_true",
        help="Generate Step 17 _contact_sheet_v2_seasonal.png",
    )
    args = parser.parse_args()

    if args.only == "animals":
        process_animals()
        if (RAW_DIR / "icons" / "mission_portrait.png").exists():
            process_portrait()
    elif args.only == "portrait":
        process_portrait()
    elif args.only == "floors":
        process_floors()
    elif args.only == "props":
        process_props()
    elif args.only == "rooftop":
        process_rooftop()
    elif args.only == "sublevels":
        process_sublevels()
    elif args.only == "v15":
        process_rooftop()
        process_sublevels()
    elif args.only == "seasonal":
        process_seasonal()
    elif args.all:
        process_animals()
        process_portrait()
        process_floors()
        process_props()
        process_rooftop()
        process_sublevels()
        process_seasonal()

    if args.contact_sheet_2a:
        sheet = build_contact_sheet_2a()
        print(f"[OK] Contact sheet 2A -> {sheet.relative_to(REPO_ROOT)}")

    if args.contact_sheet:
        sheet = build_contact_sheet_2b()
        print(f"[OK] Contact sheet 2B -> {sheet.relative_to(REPO_ROOT)}")

    if args.contact_sheet_v15:
        sheet = build_contact_sheet_v15()
        print(f"[OK] Contact sheet v1.5 -> {sheet.relative_to(REPO_ROOT)}")

    if args.contact_sheet_v2_seasonal:
        sheet = build_contact_sheet_v2_seasonal()
        print(f"[OK] Contact sheet v2 seasonal -> {sheet.relative_to(REPO_ROOT)}")

    if not any(
        [
            args.only,
            args.all,
            args.contact_sheet_2a,
            args.contact_sheet,
            args.contact_sheet_v15,
            args.contact_sheet_v2_seasonal,
        ]
    ):
        parser.print_help()


if __name__ == "__main__":
    main()
