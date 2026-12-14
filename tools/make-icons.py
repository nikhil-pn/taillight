#!/usr/bin/env python3
"""Draw Taillight's icon set with Pillow: a glowing red tail-light bar under a chevron on a night background.
Writes the Expo app icons (assets/images) and the dApp Store / site assets (store/, server/public).
Run: python3 tools/make-icons.py
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
BG = (11, 13, 18)
RED = (255, 75, 43)
WHITE = (255, 255, 255)


def mark(size, fg=RED, glow=True, transparent=False, scale=1.0):
    """The mark alone, centred, `scale` of the canvas."""
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0) if transparent else BG + (255,))
    s = size * scale
    ox = (size - s) / 2
    oy = (size - s) / 2
    layer = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    # Tail-light bar.
    bar = [ox + s * 0.14, oy + s * 0.56, ox + s * 0.86, oy + s * 0.74]
    d.rounded_rectangle(bar, radius=s * 0.09, fill=fg + (255,))
    # Chevron (the road ahead).
    cx, top = ox + s * 0.5, oy + s * 0.20
    w = s * 0.26
    t = s * 0.075
    d.polygon([(cx, top), (cx + w, top + w), (cx + w - t * 1.4, top + w), (cx, top + t * 1.4), (cx - w + t * 1.4, top + w), (cx - w, top + w)],
              fill=(fg if fg != RED else WHITE) + (255,))
    if glow:
        g = Image.new('RGBA', (size, size), (0, 0, 0, 0))
        ImageDraw.Draw(g).rounded_rectangle(bar, radius=s * 0.09, fill=RED + (200,))
        g = g.filter(ImageFilter.GaussianBlur(size * 0.05))
        img = Image.alpha_composite(img, g)
    return Image.alpha_composite(img, layer)


def main():
    a = ROOT / 'assets' / 'images'
    mark(1024).convert('RGB').save(a / 'icon.png')
    mark(1024, scale=0.62, transparent=True).save(a / 'android-icon-foreground.png')
    Image.new('RGB', (1024, 1024), BG).save(a / 'android-icon-background.png')
    mono = mark(1024, fg=WHITE, glow=False, transparent=True, scale=0.62)
    mono.save(a / 'android-icon-monochrome.png')
    mark(512, transparent=True, scale=0.9).save(a / 'splash-icon.png')
    mark(48).convert('RGB').save(a / 'favicon.png')

    store = ROOT / 'store'
    store.mkdir(exist_ok=True)
    mark(512).convert('RGB').save(store / 'icon-512.png')  # dApp Store: 512x512, no transparency
    banner = Image.new('RGB', (1200, 600), BG)
    m = mark(600)
    banner.paste(m.convert('RGB'), (0, 0))
    d = ImageDraw.Draw(banner)
    try:
        from PIL import ImageFont
        f1 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 84)
        f2 = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 34)
    except Exception:
        f1 = f2 = None
    d.text((600, 200), 'Taillight', fill=WHITE, font=f1)
    d.text((604, 320), 'Your open trade,', fill=(138, 147, 166), font=f2)
    d.text((604, 368), 'on the lock screen.', fill=(138, 147, 166), font=f2)
    banner.save(store / 'banner-1200x600.png')

    pub = ROOT / 'server' / 'public'
    pub.mkdir(exist_ok=True)
    mark(512).convert('RGB').save(pub / 'icon.png')
    mark(48).convert('RGB').save(pub / 'favicon.png')
    banner.save(pub / 'og.png')
    print('icons written')


if __name__ == '__main__':
    main()
