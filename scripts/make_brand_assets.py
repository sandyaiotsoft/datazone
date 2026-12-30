"""Generate the raster brand assets from the site's own type and colors.

Usage: python scripts/make_brand_assets.py
Outputs: public/assets/og-default.png (1200x630), public/assets/apple-touch-icon.png (180x180)
The card is drawn from project tokens; there is no stock photography or AI-generated imagery.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "assets"
FONT_DIR = Path("C:/Windows/Fonts")

PAPER = "#f1f2ec"
RAISED = "#f8f8f3"
INK = "#141815"
INK_SOFT = "#444c45"
INK_FAINT = "#5c645d"
RULE = "#b3bbb0"
ROSE_SOFT = "#d3d8cf"
SIGNAL = "#b3281b"
SIGNAL_INK = "#fff8f3"


def font(name: str, size: float) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(FONT_DIR / name), round(size))


def tracked(draw: ImageDraw.ImageDraw, xy, text, face, fill, tracking=0.0, anchor="ls"):
    """Draw text with letter tracking; anchor follows Pillow's baseline semantics."""
    x, y = xy
    if anchor == "ls":
        for char in text:
            draw.text((x, y), char, font=face, fill=fill, anchor="ls")
            x += draw.textlength(char, font=face) + tracking
    else:
        for char in text:
            draw.text((x, y), char, font=face, fill=fill, anchor="la")
            x += draw.textlength(char, font=face) + tracking


def make_og() -> None:
    s = 2
    width, height = 1200 * s, 630 * s
    image = Image.new("RGB", (width, height), PAPER)
    draw = ImageDraw.Draw(image)

    def sc(value):
        return round(value * s)

    ink = INK
    mono = "consola.ttf"
    mono_b = "consolab.ttf"
    sans = "msyh.ttc"
    sans_b = "msyhbd.ttc"
    serif = "simsun.ttc"

    # Telegram-form frame: heavy outer rule and hairline inner rule.
    draw.rectangle([sc(30), sc(26), sc(1170), sc(604)], outline=ink, width=sc(2))
    draw.rectangle([sc(38), sc(34), sc(1162), sc(596)], outline=RULE, width=sc(1))

    # Top strip.
    tracked(draw, (sc(64), sc(74)), "DATAZONE", font(mono_b, sc(18)), ink, sc(2.0))
    tracked(draw, (sc(190), sc(74)), "/ 金仓数据库技术博客", font(sans, sc(18)), INK_SOFT, sc(0.6))
    right_label = "RSS  /  LLMS.TXT  /  SITEMAP"
    label_w = sum(draw.textlength(c, font=font(mono, sc(15))) for c in right_label) + sc(0.6) * len(right_label)
    tracked(draw, (sc(1136) - label_w, sc(74)), right_label, font(mono, sc(15)), INK_SOFT, sc(0.6))
    draw.line([sc(64), sc(100), sc(1136), sc(100)], fill=ink, width=sc(1))

    # Wordmark, fitted to the left column.
    brand = "DataZone"
    brand_size = 172
    while brand_size > 80:
        brand_font = font("georgiab.ttf", sc(brand_size))
        if draw.textlength(brand, font=brand_font) <= sc(666):
            break
        brand_size -= 2
    draw.text((sc(58), sc(414)), brand, font=brand_font, fill=ink, anchor="ls")

    # Tagline.
    tag_font = font(serif, sc(31))
    draw.text((sc(762), sc(254)), "把金仓数据库的实践，", font=tag_font, fill=ink, anchor="ls")
    draw.text((sc(762), sc(318)), "写成可检索、可复用的答案。", font=tag_font, fill=ink, anchor="ls")

    # Postmark seal.
    seal = Image.new("RGBA", (sc(240), sc(240)), (0, 0, 0, 0))
    seal_draw = ImageDraw.Draw(seal)
    c = sc(120)
    seal_draw.ellipse([c - sc(62), c - sc(62), c + sc(62), c + sc(62)], outline=SIGNAL, width=sc(5))
    seal_draw.ellipse([c - sc(53), c - sc(53), c + sc(53), c + sc(53)], outline=SIGNAL, width=sc(1))
    seal_draw.text((c + sc(1), c), "已发", font=font(sans_b, sc(34)), fill=SIGNAL, anchor="mm")
    seal = seal.rotate(-9, resample=Image.Resampling.BICUBIC, expand=False)
    image.paste(seal, (sc(1042) - c, sc(428) - c), seal)

    # Bottom strip.
    draw.line([sc(64), sc(512), sc(1136), sc(512)], fill=RULE, width=sc(1))
    tracked(
        draw,
        (sc(64), sc(562)),
        "纯静态  ·  零客户端脚本  ·  Markdown 自动发布",
        font(sans, sc(18)),
        INK_SOFT,
        sc(0.4),
    )
    bottom_label = "DATAZONE / KINGBASEES"
    bottom_font = font(mono, sc(14))
    bottom_w = sum(draw.textlength(c, font=bottom_font) for c in bottom_label) + sc(0.5) * len(bottom_label)
    tracked(draw, (sc(1136) - bottom_w, sc(562)), bottom_label, bottom_font, INK_FAINT, sc(0.5))

    # Trim to final size.
    final = image.resize((1200, 630), Image.Resampling.LANCZOS)
    OUT.mkdir(parents=True, exist_ok=True)
    final.save(OUT / "og-default.png", optimize=True)


def make_touch_icon() -> None:
    s = 4
    size = 180
    image = Image.new("RGB", (size * s, size * s), SIGNAL)
    draw = ImageDraw.Draw(image)

    def sc(value):
        return round(value * s)

    # inner ring
    draw.rectangle([sc(18), sc(18), sc(162), sc(162)], outline=SIGNAL_INK, width=sc(1))
    # four rule lines of "paper"
    for x, y, w in [(46, 52, 89), (46, 76, 57), (46, 100, 89), (46, 124, 39)]:
        draw.rectangle([sc(x), sc(y), sc(x + w), sc(y + 10)], fill=SIGNAL_INK)
    draw.ellipse([sc(118), sc(74), sc(132), sc(88)], fill=SIGNAL_INK)
    final = image.resize((size, size), Image.Resampling.LANCZOS)
    final.save(OUT / "apple-touch-icon.png", optimize=True)


if __name__ == "__main__":
    make_og()
    make_touch_icon()
    print("Generated public/assets/og-default.png and apple-touch-icon.png")
