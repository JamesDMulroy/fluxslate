"""FluxSlate Icon Generator v2 — Distinguished, professional app icon.

Design: A stylized notepad page with a vibrant flux stream flowing across it.
The page has a folded corner, and a colorful gradient stream (indigo→violet→cyan)
flows diagonally across, representing the "flux" in FluxSlate. The background
is a deep navy with subtle depth. Bold and instantly recognizable at any size.
"""
import math
import os
from PIL import Image, ImageDraw, ImageFilter, ImageFont


def lerp_color(c1, c2, t):
    return tuple(int(a + (b - a) * max(0, min(1, t))) for a, b in zip(c1, c2))


def create_master_icon(size=512):
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    s = size  # shorthand

    # === BACKGROUND: Deep navy rounded square with rich gradient ===
    margin = int(s * 0.035)
    radius = int(s * 0.22)
    inner = s - 2 * margin

    bg = Image.new("RGBA", (inner, inner), (0, 0, 0, 0))
    bg_d = ImageDraw.Draw(bg)
    # Rich diagonal gradient: deep navy → indigo → deep purple
    for y in range(inner):
        for x in range(inner):
            t = (x + y) / (2 * inner)
            c1 = (8, 6, 32, 255)       # near-black navy
            c2 = (22, 15, 65, 255)      # dark indigo
            c3 = (38, 20, 90, 255)      # deep purple
            if t < 0.5:
                c = lerp_color(c1, c2, t * 2)
            else:
                c = lerp_color(c2, c3, (t - 0.5) * 2)
            bg.putpixel((x, y), c)

    # Apply rounded rect mask
    mask = Image.new("L", (inner, inner), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, inner - 1, inner - 1], radius, fill=255)
    bg_masked = Image.new("RGBA", (inner, inner), (0, 0, 0, 0))
    bg_masked.paste(bg, mask=mask)
    img.paste(bg_masked, (margin, margin), bg_masked)

    # Subtle highlight at top-left edge
    hl = Image.new("RGBA", (inner, inner), (0, 0, 0, 0))
    ImageDraw.Draw(hl).rounded_rectangle(
        [2, 2, inner - 3, inner - 3], radius - 1,
        outline=(255, 255, 255, 20), width=2
    )
    hl_m = Image.new("RGBA", (inner, inner), (0, 0, 0, 0))
    hl_m.paste(hl, mask=mask)
    img.alpha_composite(hl_m, (margin, margin))

    # === PAGE: White/light document page with folded corner ===
    page_layer = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    pd = ImageDraw.Draw(page_layer)

    # Page dimensions
    px1, py1 = int(s * 0.16), int(s * 0.12)
    px2, py2 = int(s * 0.78), int(s * 0.88)
    fold_size = int(s * 0.10)
    page_radius = int(s * 0.04)

    # Page body (slightly transparent white for depth)
    page_color = (240, 242, 255, 42)
    # Main rectangle (without the folded corner area)
    pd.rounded_rectangle([px1, py1, px2, py2], page_radius, fill=page_color)

    # Fold triangle (darker, simulates shadow)
    fold_x = px2 - fold_size
    fold_y = py1 + fold_size
    pd.polygon([(px2, py1), (px2, fold_y), (fold_x, py1)], fill=(0, 0, 0, 0))

    # Dog-ear fold (the folded flap)
    fold_layer = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    fd = ImageDraw.Draw(fold_layer)
    fd.polygon(
        [(fold_x, py1), (px2, fold_y), (fold_x, fold_y)],
        fill=(180, 185, 220, 55)
    )
    img = Image.alpha_composite(img, page_layer)
    img = Image.alpha_composite(img, fold_layer)

    # Subtle page lines
    lines_layer = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    ld = ImageDraw.Draw(lines_layer)
    line_color = (180, 190, 230, 25)
    for i in range(6):
        ly = py1 + int(s * 0.10) + i * int(s * 0.10)
        if ly < py2 - s * 0.05:
            length = int(s * (0.35 + (i % 3) * 0.08))
            lx1 = px1 + int(s * 0.06)
            lx2 = min(lx1 + length, px2 - int(s * 0.06))
            ld.line([(lx1, ly), (lx2, ly)], fill=line_color, width=max(1, int(s * 0.005)))
    img = Image.alpha_composite(img, lines_layer)

    # === FLUX STREAM: The signature element — a vibrant gradient ribbon ===
    stream_layer = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    glow_layer = Image.new("RGBA", (s, s), (0, 0, 0, 0))

    # The flux stream flows as a smooth S-curve from bottom-left to top-right
    stream_width = int(s * 0.055)
    glow_width = int(s * 0.12)
    num_points = 200

    # Gradient colors along the stream
    colors = [
        (79, 70, 229, 255),    # indigo
        (99, 102, 241, 255),   # bright indigo
        (129, 140, 248, 255),  # lighter indigo
        (139, 92, 246, 255),   # violet
        (167, 139, 250, 255),  # light violet
        (56, 189, 248, 255),   # sky blue
        (34, 211, 238, 255),   # cyan
    ]

    def get_stream_color(t):
        """Get color at position t (0-1) along the gradient."""
        n = len(colors) - 1
        idx = min(int(t * n), n - 1)
        frac = (t * n) - idx
        return lerp_color(colors[idx], colors[idx + 1], frac)

    # Generate S-curve path
    points = []
    for i in range(num_points):
        t = i / (num_points - 1)
        # S-curve from (0.12, 0.82) to (0.88, 0.18) with sine wave modulation
        x = s * (0.12 + t * 0.76)
        base_y = s * (0.82 - t * 0.64)
        wave = math.sin(t * math.pi * 2.5 + 0.5) * s * 0.06
        y = base_y + wave
        points.append((x, y, t))

    # Draw glow (wide, semi-transparent)
    for i in range(len(points) - 1):
        x1, y1, t1 = points[i]
        x2, y2, t2 = points[i + 1]
        c = get_stream_color((t1 + t2) / 2)
        glow_c = (c[0], c[1], c[2], 35)
        ImageDraw.Draw(glow_layer).line(
            [(x1, y1), (x2, y2)], fill=glow_c, width=glow_width
        )

    glow_layer = glow_layer.filter(ImageFilter.GaussianBlur(s * 0.025))
    img = Image.alpha_composite(img, glow_layer)

    # Draw stream (crisp, with gradient)
    for i in range(len(points) - 1):
        x1, y1, t1 = points[i]
        x2, y2, t2 = points[i + 1]
        c = get_stream_color((t1 + t2) / 2)
        ImageDraw.Draw(stream_layer).line(
            [(x1, y1), (x2, y2)], fill=c, width=stream_width
        )

    # Soften the stream edges slightly
    stream_layer = stream_layer.filter(ImageFilter.GaussianBlur(s * 0.004))
    img = Image.alpha_composite(img, stream_layer)

    # === CURSOR: A bright caret at the intersection point ===
    cursor_layer = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    cd = ImageDraw.Draw(cursor_layer)

    # Place cursor where stream crosses the middle of the page
    cursor_t = 0.45
    cx = s * (0.12 + cursor_t * 0.76)
    cy = s * (0.82 - cursor_t * 0.64) + math.sin(cursor_t * math.pi * 2.5 + 0.5) * s * 0.06
    cursor_h = int(s * 0.08)
    cursor_w = max(2, int(s * 0.016))

    # Cursor glow
    glow_r = int(cursor_h * 1.8)
    cg = Image.new("RGBA", (glow_r * 2, glow_r * 2), (0, 0, 0, 0))
    ImageDraw.Draw(cg).ellipse([0, 0, glow_r * 2, glow_r * 2], fill=(165, 180, 252, 80))
    cg = cg.filter(ImageFilter.GaussianBlur(glow_r * 0.35))
    img.alpha_composite(cg, (int(cx - glow_r), int(cy - glow_r)))

    # Cursor bar
    cd.rounded_rectangle(
        [int(cx - cursor_w / 2), int(cy - cursor_h / 2),
         int(cx + cursor_w / 2), int(cy + cursor_h / 2)],
        max(1, cursor_w),
        fill=(255, 255, 255, 240)
    )
    img = Image.alpha_composite(img, cursor_layer)

    # === Subtle noise/texture overlay for depth ===
    import random
    random.seed(42)
    noise = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    for _ in range(int(s * s * 0.003)):
        nx, ny = random.randint(0, s - 1), random.randint(0, s - 1)
        noise.putpixel((nx, ny), (255, 255, 255, random.randint(2, 6)))
    # Apply noise only within the icon bounds
    noise_masked = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    full_mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(full_mask).rounded_rectangle(
        [margin, margin, margin + inner - 1, margin + inner - 1], radius, fill=255
    )
    noise_masked.paste(noise, mask=full_mask)
    img = Image.alpha_composite(img, noise_masked)

    return img


def generate_all_icons(output_dir):
    master = create_master_icon(512)

    tauri_icons = {
        "32x32.png": 32,
        "128x128.png": 128,
        "128x128@2x.png": 256,
        "icon.png": 512,
        "Square30x30Logo.png": 30,
        "Square44x44Logo.png": 44,
        "Square71x71Logo.png": 71,
        "Square89x89Logo.png": 89,
        "Square107x107Logo.png": 107,
        "Square142x142Logo.png": 142,
        "Square150x150Logo.png": 150,
        "Square284x284Logo.png": 284,
        "Square310x310Logo.png": 310,
        "StoreLogo.png": 50,
    }

    for filename, sz in tauri_icons.items():
        resized = master.resize((sz, sz), Image.LANCZOS)
        resized.save(os.path.join(output_dir, filename), "PNG")
        print(f"  {filename} ({sz}x{sz})")

    ico_sizes = [16, 24, 32, 48, 64, 128, 256]
    ico_frames = [master.resize((s, s), Image.LANCZOS) for s in ico_sizes]
    ico_path = os.path.join(output_dir, "icon.ico")
    ico_frames[0].save(
        ico_path, format="ICO",
        sizes=[(s, s) for s in ico_sizes],
        append_images=ico_frames[1:]
    )
    print(f"  icon.ico ({', '.join(str(s) for s in ico_sizes)})")

    return master


if __name__ == "__main__":
    script_dir = os.path.dirname(os.path.abspath(__file__))
    project_root = os.path.dirname(script_dir)
    icons_dir = os.path.join(project_root, "app", "src-tauri", "icons")
    public_dir = os.path.join(project_root, "app", "public")

    os.makedirs(icons_dir, exist_ok=True)
    os.makedirs(public_dir, exist_ok=True)

    print("Generating FluxSlate icons...")
    master = generate_all_icons(icons_dir)

    master.resize((64, 64), Image.LANCZOS).save(
        os.path.join(public_dir, "fluxpad-64.png"), "PNG"
    )
    master.resize((128, 128), Image.LANCZOS).save(
        os.path.join(public_dir, "fluxpad-128.png"), "PNG"
    )
    master.save(os.path.join(public_dir, "fluxpad-512.png"), "PNG")
    print("  public/fluxpad-64.png, fluxpad-128.png, fluxpad-512.png")

    master.save(os.path.join(script_dir, "icon_preview.png"), "PNG")
    print(f"\nDone! Preview saved to scripts/icon_preview.png")
