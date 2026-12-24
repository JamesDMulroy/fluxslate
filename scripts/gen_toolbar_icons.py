"""Generate toolbar icon PNGs for FluxSlate using Pillow.
Creates proper filled/styled icons at multiple sizes.
"""
from PIL import Image, ImageDraw, ImageFont
import os

OUT_DIR = os.path.join(os.path.dirname(__file__), "..", "app", "public", "icons")
os.makedirs(OUT_DIR, exist_ok=True)

SIZE = 32  # base icon size (will also make 16 and 24)
# Colors: light icons for dark theme (will use CSS filter for light theme)
FG = (200, 200, 220)
FG_DIM = (120, 120, 150)
ACCENT = (99, 102, 241)  # indigo
TRANSPARENT = (0, 0, 0, 0)


def new_canvas(sz=SIZE):
    return Image.new("RGBA", (sz, sz), TRANSPARENT), ImageDraw.Draw(Image.new("RGBA", (sz, sz), TRANSPARENT))


def save_icon(img, name):
    for s in [16, 20, 24, 32]:
        resized = img.resize((s, s), Image.LANCZOS)
        resized.save(os.path.join(OUT_DIR, f"{name}-{s}.png"), "PNG")
    img.save(os.path.join(OUT_DIR, f"{name}.png"), "PNG")


def icon_new_note():
    """Page with lines — note icon"""
    img = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    d = ImageDraw.Draw(img)
    # Page body
    d.rounded_rectangle([6, 2, 26, 30], radius=3, outline=FG, width=2)
    # Lines
    d.line([10, 10, 22, 10], fill=FG_DIM, width=2)
    d.line([10, 15, 19, 15], fill=FG_DIM, width=2)
    d.line([10, 20, 21, 20], fill=FG_DIM, width=2)
    # Plus badge
    d.ellipse([19, 19, 31, 31], fill=ACCENT)
    d.line([23, 25, 27, 25], fill=(255, 255, 255), width=2)
    d.line([25, 23, 25, 27], fill=(255, 255, 255), width=2)
    save_icon(img, "icon-new-note")


def icon_new_code():
    """Angle brackets — code icon"""
    img = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    d = ImageDraw.Draw(img)
    # Left bracket <
    d.line([10, 8, 4, 16, 10, 24], fill=FG, width=2, joint="curve")
    # Right bracket >
    d.line([22, 8, 28, 16, 22, 24], fill=FG, width=2, joint="curve")
    # Slash
    d.line([18, 6, 14, 26], fill=ACCENT, width=2)
    # Plus badge
    d.ellipse([19, 19, 31, 31], fill=ACCENT)
    d.line([23, 25, 27, 25], fill=(255, 255, 255), width=2)
    d.line([25, 23, 25, 27], fill=(255, 255, 255), width=2)
    save_icon(img, "icon-new-code")


def icon_open():
    """Folder icon"""
    img = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    d = ImageDraw.Draw(img)
    # Folder body
    d.rounded_rectangle([3, 10, 29, 28], radius=2, fill=(40, 40, 70), outline=FG, width=2)
    # Folder tab
    d.rounded_rectangle([3, 6, 15, 12], radius=2, fill=(40, 40, 70), outline=FG, width=2)
    d.rectangle([3, 10, 15, 12], fill=(40, 40, 70))
    # Arrow up
    d.line([16, 22, 16, 15], fill=ACCENT, width=2)
    d.line([13, 18, 16, 15, 19, 18], fill=ACCENT, width=2, joint="curve")
    save_icon(img, "icon-open")


def icon_save():
    """Floppy disk icon"""
    img = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    d = ImageDraw.Draw(img)
    # Disk body
    d.rounded_rectangle([4, 4, 28, 28], radius=3, fill=(30, 30, 55), outline=FG, width=2)
    # Top slot (save area)
    d.rectangle([10, 4, 22, 12], fill=(20, 20, 40), outline=FG_DIM, width=1)
    # Metal slider in slot
    d.rectangle([18, 5, 21, 12], fill=FG_DIM)
    # Label area bottom
    d.rounded_rectangle([8, 17, 24, 27], radius=2, fill=(50, 50, 85), outline=FG_DIM, width=1)
    # Label lines
    d.line([10, 20, 22, 20], fill=FG_DIM, width=1)
    d.line([10, 23, 18, 23], fill=FG_DIM, width=1)
    save_icon(img, "icon-save")


def icon_save_as():
    """Floppy disk + pencil badge"""
    img = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    d = ImageDraw.Draw(img)
    # Disk body (slightly shifted left)
    d.rounded_rectangle([2, 4, 26, 28], radius=3, fill=(30, 30, 55), outline=FG, width=2)
    # Top slot
    d.rectangle([8, 4, 20, 12], fill=(20, 20, 40), outline=FG_DIM, width=1)
    d.rectangle([16, 5, 19, 12], fill=FG_DIM)
    # Label area
    d.rounded_rectangle([6, 17, 22, 27], radius=2, fill=(50, 50, 85), outline=FG_DIM, width=1)
    # Pencil badge
    d.ellipse([19, 19, 31, 31], fill=ACCENT)
    # Pencil shape (tiny)
    d.line([23, 27, 27, 23], fill=(255, 255, 255), width=2)
    d.rectangle([22, 26, 24, 28], fill=(255, 255, 255))
    save_icon(img, "icon-save-as")


def icon_split():
    """Split pane icon"""
    img = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    d = ImageDraw.Draw(img)
    # Outer frame
    d.rounded_rectangle([3, 5, 29, 27], radius=3, outline=FG, width=2)
    # Vertical divider
    d.line([16, 5, 16, 27], fill=ACCENT, width=2)
    # Left pane lines
    d.line([6, 11, 13, 11], fill=FG_DIM, width=1)
    d.line([6, 14, 11, 14], fill=FG_DIM, width=1)
    d.line([6, 17, 12, 17], fill=FG_DIM, width=1)
    # Right pane preview box
    d.rectangle([19, 10, 26, 16], fill=(40, 40, 70), outline=FG_DIM, width=1)
    d.line([19, 19, 26, 19], fill=FG_DIM, width=1)
    d.line([19, 22, 24, 22], fill=FG_DIM, width=1)
    save_icon(img, "icon-split")


def icon_restore():
    """Circular arrow — undo/restore"""
    img = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    d = ImageDraw.Draw(img)
    # Arc (circular arrow)
    d.arc([6, 6, 26, 26], start=200, end=340, fill=FG, width=2)
    d.arc([6, 6, 26, 26], start=340, end=160, fill=FG_DIM, width=2)
    # Arrowhead
    d.polygon([(22, 5), (28, 10), (22, 13)], fill=FG)
    save_icon(img, "icon-restore")


def icon_gear():
    """Settings gear icon"""
    img = Image.new("RGBA", (SIZE, SIZE), TRANSPARENT)
    d = ImageDraw.Draw(img)
    cx, cy = 16, 16
    # Outer gear (simplified — circle with notches)
    d.ellipse([6, 6, 26, 26], outline=FG, width=2)
    # Inner circle
    d.ellipse([11, 11, 21, 21], fill=TRANSPARENT, outline=FG, width=2)
    # Gear teeth (8 lines radiating out)
    import math
    for i in range(8):
        angle = i * math.pi / 4
        x1 = cx + 11 * math.cos(angle)
        y1 = cy + 11 * math.sin(angle)
        x2 = cx + 15 * math.cos(angle)
        y2 = cy + 15 * math.sin(angle)
        d.line([x1, y1, x2, y2], fill=FG, width=3)
    # Redraw inner for clean look
    d.ellipse([10, 10, 22, 22], fill=(0, 0, 0, 0))
    d.ellipse([10, 10, 22, 22], outline=FG, width=2)
    # Center dot
    d.ellipse([13, 13, 19, 19], fill=ACCENT)
    save_icon(img, "icon-gear")


if __name__ == "__main__":
    icon_new_note()
    icon_new_code()
    icon_open()
    icon_save()
    icon_save_as()
    icon_split()
    icon_restore()
    icon_gear()
    print(f"Generated toolbar icons in {OUT_DIR}")
