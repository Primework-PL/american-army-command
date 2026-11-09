"""Map loading screen pictures for AAOLevelLoading (owner, 9 Nov 2026): the launcher's loading pictures as 1024x512
textures (the 16:9 picture squeezed into 2:1; AAOLevelLoading stretches it back), imported with DXT1 by the class."""
from pathlib import Path
from PIL import Image
HERE = Path(__file__).resolve().parents[1]
SRC = HERE.parent / 'launcher' / 'assets'
OUT = HERE / 'build' / 'type'
OUT.mkdir(parents=True, exist_ok=True)
PICTURES = {'LoadUrbanAssault': SRC / 'loading' / 'urban-assault-3.jpg',
            'LoadSnakePlain': SRC / 'loading' / 'sf-snake-plain-1.jpg',
            'LoadDefault': SRC / 'img' / 'winter-fortress.jpg'}
for name, src in PICTURES.items():
    im = Image.open(src).convert('RGB')
    w, h = im.size
    if w / h > 16 / 9:
        nw = round(h * 16 / 9); im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = round(w * 9 / 16); im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    im.resize((1024, 512), Image.LANCZOS).save(OUT / (name + '.tga'))
    print(name + '.tga', 'from', src.name)
