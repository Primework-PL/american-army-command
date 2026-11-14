"""ES2 map thumbnails (owner, 14 Nov 2026: "miniaturki tez dorob jakies z tych map do ES2").

The original 2.8.5 has no picture of its own for the ES2 maps: its mission pages (System/DynamicContent/NML/nml_deploy/
x_deploy_es2_bridge.nml, x_deploy_sf_es2_border.nml) show the levelshots of Bridge and Border. So the ES2 thumbnails
are those levelshots with the game's own yellow "ES2" flag (T_AA2_ES2.ES2_yellow_ES2flag, exported with UModel
-game=aa2) as a badge, so a player tells them from the classic maps at a glance.

Usage: python tools/make-es2-thumbs.py <ES2_yellow_ES2flag.png>
Writes es2-bridge.jpg and es2-border.jpg into launcher/, site/ and work/input-probe/admin/ assets/maps (where those folders exist)."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'work/input-probe/launcher/assets/maps'
OUTS = [SRC, ROOT / 'site/assets/maps', ROOT / 'work/input-probe/admin/assets/maps']
MAPS = {'es2-bridge': 'bridge', 'es2-border': 'border', 'es2-urban-assault': 'urban-assault', 'es2-sf-courtyard': 'sf-courtyard',
        'es2-sf-hospital': 'sf-hospital', 'es2-sf-extraction': 'sf-extraction'}

def badge(flag, width):
    f = flag.convert('RGB')
    h = round(width * f.height / f.width)
    f = f.resize((width, h), Image.LANCZOS)
    out = Image.new('RGB', (width + 4, h + 4), (20, 20, 16))  # thin dark frame
    out.paste(f, (2, 2))
    return out

def make(base, flag):
    im = Image.open(base).convert('RGB')
    w, h = im.size
    m = min(w, h)  # same badge size on square and wide pictures
    b = badge(flag, round(m * 0.42))
    x, y = w - b.width - round(m * 0.04), h - b.height - round(m * 0.04)
    shadow = Image.new('L', (w, h), 0)
    ImageDraw.Draw(shadow).rectangle([x + 3, y + 3, x + b.width + 3, y + b.height + 3], fill=150)
    im.paste((0, 0, 0), (0, 0), shadow.filter(ImageFilter.GaussianBlur(3)))
    im.paste(b, (x, y))
    return im

def main():
    flag = Image.open(sys.argv[1])
    for name, base in MAPS.items():
        im = make(SRC / f'{base}.jpg', flag)
        for d in OUTS:
            if d.is_dir():
                im.save(d / f'{name}.jpg', quality=88)
                print(d / f'{name}.jpg')

if __name__ == '__main__':
    main()
