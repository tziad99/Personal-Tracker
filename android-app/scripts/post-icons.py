"""Run after `npm run icons`: adds the themed (monochrome) launcher icon and the
notification small icon (ic_stat_daftar), both cut from the gold glyph in assets/icon.png."""
import os, re, sys
from PIL import Image

root = os.path.join(os.path.dirname(__file__), '..')
res = os.path.join(root, 'android', 'app', 'src', 'main', 'res')
if not os.path.isdir(res):
    sys.exit('res folder missing — run "npx cap add android" first')

src = Image.open(os.path.join(root, 'assets', 'icon.png')).convert('RGB')
lum = src.convert('L')
mask = lum.point(lambda v: 255 if v > 110 else 0)          # gold glyph -> white, dark background -> transparent
bbox = mask.getbbox()
glyph = mask.crop(bbox)
white = Image.new('RGBA', glyph.size, (255, 255, 255, 255))
white.putalpha(glyph)

def fit(img, box, canvas):
    s = box / max(img.size)
    r = img.resize((max(1, round(img.width * s)), max(1, round(img.height * s))), Image.LANCZOS)
    out = Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    out.paste(r, ((canvas - r.width) // 2, (canvas - r.height) // 2), r)
    return out

# Themed icon: 108dp canvas @4x, glyph kept inside the 66dp safe zone
os.makedirs(os.path.join(res, 'drawable-nodpi'), exist_ok=True)
fit(white, 240, 432).save(os.path.join(res, 'drawable-nodpi', 'ic_launcher_monochrome.png'))
for name in ('ic_launcher.xml', 'ic_launcher_round.xml'):
    p = os.path.join(res, 'mipmap-anydpi-v26', name)
    if os.path.exists(p):
        x = open(p, encoding='utf-8').read()
        if '<monochrome' not in x:
            x = x.replace('</adaptive-icon>', '    <monochrome android:drawable="@drawable/ic_launcher_monochrome"/>\n</adaptive-icon>')
            open(p, 'w', encoding='utf-8').write(x)

# Notification small icon
for d, px in {'mdpi': 24, 'hdpi': 36, 'xhdpi': 48, 'xxhdpi': 72, 'xxxhdpi': 96}.items():
    os.makedirs(os.path.join(res, f'drawable-{d}'), exist_ok=True)
    fit(white, px * 0.9, px).save(os.path.join(res, f'drawable-{d}', 'ic_stat_daftar.png'))
print('post-icons: monochrome launcher layer + ic_stat_daftar added')
