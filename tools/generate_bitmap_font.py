#!/usr/bin/env python3
"""
Happy High-Rise — 1-Bit Crisp Bitmap Font Atlas Baker.

Bakes public/assets/fonts/pixel_font_atlas.png + pixel_font_metrics.json from
public/assets/fonts/pixel.ttf covering:
  - ASCII 32..126
  - Latin-1 Extended EN/ES/FR chars:
    ÁÉÍÓÚÜÑáéíóúüñ¿¡ÀÂÇÈÊËÎÏÔÙÛàâçèêëîïôùû
"""

from __future__ import annotations

import json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

REPO_ROOT = Path(__file__).resolve().parent.parent
FONT_TTF = REPO_ROOT / "public" / "assets" / "fonts" / "pixel.ttf"
OUT_PNG = REPO_ROOT / "public" / "assets" / "fonts" / "pixel_font_atlas.png"
OUT_JSON = REPO_ROOT / "public" / "assets" / "fonts" / "pixel_font_metrics.json"

ASCII_CHARS = "".join(chr(c) for c in range(32, 127))
LATIN_EXT_CHARS = "ÁÉÍÓÚÜÑáéíóúüñ¿¡ÀÂÇÈÊËÎÏÔÙÛàâçèêëîïôùû"

# Preserve order and deduplicate
ALL_CHARS = list(dict.fromkeys(ASCII_CHARS + LATIN_EXT_CHARS))

FONT_SIZE = 8
COLS = 16
CELL_PAD = 1


def main() -> None:
    if not FONT_TTF.exists():
        raise FileNotFoundError(f"Missing font source: {FONT_TTF}")

    # Load Silkscreen Regular at native 8px pixel grid size
    font = ImageFont.truetype(str(FONT_TTF), FONT_SIZE)

    # Measure all glyphs first to pick uniform clean cell box
    glyph_data: dict[str, dict[str, int]] = {}
    rendered: dict[str, Image.Image] = {}

    canvas_tmp_w = 24
    canvas_tmp_h = 24
    baseline_y = 14

    max_w = 0
    min_top = canvas_tmp_h
    max_bottom = 0

    for ch in ALL_CHARS:
        tmp = Image.new("L", (canvas_tmp_w, canvas_tmp_h), 0)
        d = ImageDraw.Draw(tmp)
        # Render crisp bitmap without anti-aliasing blur
        d.fontmode = "1"
        d.text((4, baseline_y), ch, fill=255, font=font, anchor="ls")
        arr = np.array(tmp)
        # Hard 1-bit binary threshold just in case
        mask = arr >= 128
        ys, xs = np.where(mask)
        adv = max(2, int(round(font.getlength(ch))))

        if ch == " ":
            rendered[ch] = Image.new("RGBA", (adv, 1), (0, 0, 0, 0))
            glyph_data[ch] = {"x": 0, "y": 0, "w": 0, "h": 0, "ox": 0, "oy": 0, "advance": max(3, adv)}
            continue

        if len(xs) == 0:
            rendered[ch] = Image.new("RGBA", (adv, 1), (0, 0, 0, 0))
            glyph_data[ch] = {"x": 0, "y": 0, "w": 0, "h": 0, "ox": 0, "oy": 0, "advance": adv}
            continue

        x0, x1 = int(xs.min()), int(xs.max())
        y0, y1 = int(ys.min()), int(ys.max())
        min_top = min(min_top, y0)
        max_bottom = max(max_bottom, y1)
        gw = x1 - x0 + 1
        gh = y1 - y0 + 1
        max_w = max(max_w, gw)

        crop_mask = mask[y0 : y1 + 1, x0 : x1 + 1]
        rgba = np.zeros((gh, gw, 4), dtype=np.uint8)
        rgba[crop_mask] = (255, 255, 255, 255)
        rendered[ch] = Image.fromarray(rgba, mode="RGBA")
        glyph_data[ch] = {
            "x": 0,
            "y": 0,
            "w": gw,
            "h": gh,
            "ox": x0 - 4,
            "oy": y0,
            "advance": max(gw + 1, adv),
        }

    # Normalize oy relative to global top (min_top) so accented letters align cleanly!
    line_height = (max_bottom - min_top + 1)
    cell_w = max_w + CELL_PAD * 2
    cell_h = line_height + CELL_PAD * 2
    rows = (len(ALL_CHARS) + COLS - 1) // COLS
    atlas = Image.new("RGBA", (COLS * cell_w, rows * cell_h), (0, 0, 0, 0))

    metrics_glyphs: dict[str, dict[str, int]] = {}
    for idx, ch in enumerate(ALL_CHARS):
        col = idx % COLS
        row = idx // COLS
        cx = col * cell_w + CELL_PAD
        cy = row * cell_h + CELL_PAD
        g = glyph_data[ch]
        if g["w"] > 0 and g["h"] > 0:
            sprite = rendered[ch]
            atlas.paste(sprite, (cx, cy), sprite)
            metrics_glyphs[ch] = {
                "x": cx,
                "y": cy,
                "w": g["w"],
                "h": g["h"],
                "ox": g["ox"],
                "oy": g["oy"] - min_top,
                "advance": g["advance"],
            }
        else:
            metrics_glyphs[ch] = {
                "x": cx,
                "y": cy,
                "w": 0,
                "h": 0,
                "ox": 0,
                "oy": 0,
                "advance": g["advance"],
            }

    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT_PNG, format="PNG")

    meta = {
        "sourceFont": "pixel.ttf (Silkscreen Regular)",
        "size": FONT_SIZE,
        "lineHeight": line_height,
        "baseline": baseline_y - min_top,
        "atlasWidth": atlas.size[0],
        "atlasHeight": atlas.size[1],
        "charCount": len(ALL_CHARS),
        "glyphs": metrics_glyphs,
    }
    OUT_JSON.write_text(json.dumps(meta, ensure_ascii=False, indent=2), encoding="utf-8")

    # Verify strict 1-bit binary alpha
    alphas = set(np.unique(np.array(atlas)[:, :, 3]).tolist())
    assert alphas.issubset({0, 255}), f"Non-binary alpha in font atlas: {alphas}"

    print(f"[OK] {OUT_PNG.relative_to(REPO_ROOT)} -> {atlas.size[0]}x{atlas.size[1]}px")
    print(f"[OK] {OUT_JSON.relative_to(REPO_ROOT)} -> {len(ALL_CHARS)} glyphs (lineHeight={line_height}, baseline={meta['baseline']})")


if __name__ == "__main__":
    main()
