"""Generate custom NSIS installer images for FluxSlate.

Creates:
- installer-header.bmp  (150x57) — top banner on most pages
- installer-sidebar.bmp (164x314) — left sidebar on welcome/finish pages

Uses FluxSlate's dark indigo palette.
"""

from PIL import Image, ImageDraw, ImageFont
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "app", "src-tauri", "icons")

# FluxSlate palette
BG_DARK = (10, 10, 18)       # #0a0a12
BG_MID = (22, 22, 42)        # #16162a
ACCENT = (99, 102, 241)      # #6366f1
ACCENT_GLOW = (165, 180, 252)  # #a5b4fc
TEXT = (228, 228, 239)        # #e4e4ef
TEXT_DIM = (153, 153, 184)    # #9999b8


def draw_flowing_lines(draw, x_start, y_start, w, h, count=5, color=ACCENT):
    """Draw decorative flowing lines (FluxSlate motif)."""
    import math
    for i in range(count):
        y = y_start + int(h * (i + 1) / (count + 1))
        points = []
        for x in range(x_start, x_start + w, 2):
            phase = (x - x_start) / w * math.pi * 2 + i * 0.8
            dy = int(math.sin(phase) * 3)
            points.append((x, y + dy))
        if len(points) > 1:
            alpha = max(40, 180 - i * 30)
            line_color = (color[0], color[1], color[2], alpha) if len(color) == 3 else color
            # BMP doesn't support alpha, so blend manually
            r = int(BG_DARK[0] + (color[0] - BG_DARK[0]) * alpha / 255)
            g = int(BG_DARK[1] + (color[1] - BG_DARK[1]) * alpha / 255)
            b = int(BG_DARK[2] + (color[2] - BG_DARK[2]) * alpha / 255)
            draw.line(points, fill=(r, g, b), width=1)


def gen_header():
    """150x57 header banner."""
    img = Image.new("RGB", (150, 57), BG_DARK)
    draw = ImageDraw.Draw(img)

    # Gradient bar at bottom
    for x in range(150):
        t = x / 150
        r = int(ACCENT[0] * t + BG_MID[0] * (1 - t))
        g = int(ACCENT[1] * t + BG_MID[1] * (1 - t))
        b = int(ACCENT[2] * t + BG_MID[2] * (1 - t))
        draw.line([(x, 54), (x, 57)], fill=(r, g, b))

    # Flowing lines in background
    draw_flowing_lines(draw, 0, 5, 150, 45, count=4)

    # Text
    try:
        font = ImageFont.truetype("segoeui.ttf", 18)
        font_sm = ImageFont.truetype("segoeui.ttf", 10)
    except OSError:
        font = ImageFont.load_default()
        font_sm = font

    draw.text((10, 10), "FluxSlate", fill=TEXT, font=font)
    draw.text((10, 33), "v0.2.0", fill=TEXT_DIM, font=font_sm)

    path = os.path.join(OUT, "installer-header.bmp")
    img.save(path, "BMP")
    print(f"  Header: {path}")


def gen_sidebar():
    """164x314 sidebar image."""
    img = Image.new("RGB", (164, 314), BG_DARK)
    draw = ImageDraw.Draw(img)

    # Subtle gradient overlay from bottom
    for y in range(314):
        t = y / 314
        r = int(BG_DARK[0] * (1 - t) + BG_MID[0] * t)
        g = int(BG_DARK[1] * (1 - t) + BG_MID[1] * t)
        b = int(BG_DARK[2] * (1 - t) + BG_MID[2] * t)
        draw.line([(0, y), (163, y)], fill=(r, g, b))

    # Accent stripe on right edge
    for y in range(314):
        t = y / 314
        alpha = int(255 * (0.3 + 0.4 * t))
        r = int(BG_MID[0] + (ACCENT[0] - BG_MID[0]) * alpha / 255)
        g = int(BG_MID[1] + (ACCENT[1] - BG_MID[1]) * alpha / 255)
        b = int(BG_MID[2] + (ACCENT[2] - BG_MID[2]) * alpha / 255)
        draw.line([(161, y), (163, y)], fill=(r, g, b))

    # Flowing lines
    draw_flowing_lines(draw, 10, 80, 140, 150, count=6)

    # Load FluxSlate icon if exists
    icon_path = os.path.join(OUT, "128x128.png")
    if os.path.exists(icon_path):
        icon = Image.open(icon_path).convert("RGBA")
        icon = icon.resize((64, 64), Image.LANCZOS)
        # Composite onto dark background
        bg_patch = Image.new("RGBA", (64, 64), (*BG_DARK, 255))
        bg_patch = Image.alpha_composite(bg_patch, icon)
        img.paste(bg_patch.convert("RGB"), (50, 30))

    # Text
    try:
        font_title = ImageFont.truetype("segoeui.ttf", 20)
        font_sub = ImageFont.truetype("segoeui.ttf", 11)
        font_sm = ImageFont.truetype("segoeui.ttf", 9)
    except OSError:
        font_title = ImageFont.load_default()
        font_sub = font_title
        font_sm = font_title

    draw.text((30, 105), "FluxSlate", fill=TEXT, font=font_title)
    draw.text((42, 130), "v0.2.0", fill=ACCENT_GLOW, font=font_sub)

    # Bottom tagline
    draw.text((15, 280), "Notes. Docs. Code.", fill=TEXT_DIM, font=font_sub)
    draw.text((22, 296), "summitflux.com", fill=(80, 80, 120), font=font_sm)

    path = os.path.join(OUT, "installer-sidebar.bmp")
    img.save(path, "BMP")
    print(f"  Sidebar: {path}")


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    print("Generating FluxSlate installer images...")
    gen_header()
    gen_sidebar()
    print("Done!")
