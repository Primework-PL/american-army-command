"""Skin 1 icons (design/f1-menu, 8 Nov 2026) rasterised from the design's own SVGs with headless Chrome (no SVG library
in the build environment), plus the AAO285 logo and the team row fade. Output: build/type/Icon*.tga and AAOIcons.uc.
Ids (AAOIcons.Draw): 0 squad leader (3 chevrons), 1 fireteam leader (2), 2 member (1), 3 staff star, 4 U.S. Army
dog tag, 5 tournament trophy, 6 supporter diamond, 7 veteran laurel, 8 heart outline, 9 heart filled, 10 logo,
11 row fade (white, alpha 1 -> 0 over 60 % of the width, tinted by the caller), 12 speaker, 13 speaker muted, 14 padlock, 15 radio, 16 Discord, 17 link arrow, 18 banner."""
from pathlib import Path
import subprocess, tempfile, re, os
from PIL import Image
HERE = Path(__file__).resolve().parents[1]
ROOT = HERE.parents[2]
DESIGN = ROOT / 'design/f1-menu'
OUT = HERE / 'build/type'
OUT.mkdir(parents=True, exist_ok=True)
CHROME = os.environ.get('CHROME') or (r'C:\Program Files\Google\Chrome\Application\chrome.exe' if os.name == 'nt' else '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome')
def svg_file(name, colour='#ffffff'):
    t = (DESIGN / 'assets/icons' / (name + '.svg')).read_text()
    return re.sub(r'#e9ecef', colour, t)
DIST = {
 'staff': ('#d9b134', '<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" fill="currentColor"/>'),
 'army': ('#d7dde2', '<path d="M7.5 3.5h9a2.5 2.5 0 0 1 2.5 2.5v12a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a2.5 2.5 0 0 1 2.5-2.5z" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="6.6" r="1.2" fill="currentColor"/><path d="M12 9.6l1.25 2.55 2.8.4-2.03 1.98.48 2.79L12 16l-2.5 1.32.48-2.79-2.03-1.98 2.8-.4z" fill="currentColor"/>'),
 'trophy': ('#e8bd68', '<path d="M7 3h10v4.5a5 5 0 0 1-10 0z" fill="currentColor"/><path d="M7 5H4v1.5A3.5 3.5 0 0 0 7.5 10M17 5h3v1.5A3.5 3.5 0 0 1 16.5 10" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10.5 12.3h3V16h-3z" fill="currentColor"/><path d="M8 17h8l1 3.5H7z" fill="currentColor"/>'),
 'supporter': ('#9fc7d9', '<path d="M12 2.8l8.4 8.4L12 21.6l-8.4-10.4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M3.6 11.2h16.8M12 2.8l-3.6 8.4L12 21.6l3.6-10.4z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>'),
 # veteran (claimed AATracker account, owner 7 Nov "znak weterana"): laurel wreath in the same line style
 'veteran': ('#a3bf6b', '<g fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M8.2 20.5C4.2 17.8 3 12.6 5 8"/><path d="M15.8 20.5c4-2.7 5.2-7.9 3.2-12.5"/></g><g fill="currentColor"><ellipse cx="4.6" cy="10.2" rx="1.1" ry="2.1" transform="rotate(-25 4.6 10.2)"/><ellipse cx="4.8" cy="14.4" rx="1.1" ry="2.1" transform="rotate(-50 4.8 14.4)"/><ellipse cx="6.9" cy="18.1" rx="1.1" ry="2.1" transform="rotate(-70 6.9 18.1)"/><ellipse cx="19.4" cy="10.2" rx="1.1" ry="2.1" transform="rotate(25 19.4 10.2)"/><ellipse cx="19.2" cy="14.4" rx="1.1" ry="2.1" transform="rotate(50 19.2 14.4)"/><ellipse cx="17.1" cy="18.1" rx="1.1" ry="2.1" transform="rotate(70 17.1 18.1)"/><path d="M12 5.2l1.3 2.6 2.9.4-2.1 2 .5 2.9L12 11.8l-2.6 1.3.5-2.9-2.1-2 2.9-.4z"/></g>'),
}
HEART = 'M12 20.3s-7.6-4.6-7.6-10.1A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.6 2.6c0 5.5-7.6 10.1-7.6 10.1z'
SPK = '<path d="M2 5.5H4.5L8 2.5V13.5L4.5 10.5H2Z" fill="#ffffff"/>'
svgs = [
 svg_file('pos-squad-leader'), svg_file('pos-fireteam-leader'), svg_file('pos-member'),
 *[f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" style="color:{c}">{p}</svg>' for c, p in (DIST[k] for k in ('staff','army','trophy','supporter','veteran'))],
 f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="{HEART}" fill="none" stroke="#e8705f" stroke-width="2"/></svg>',
 f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="{HEART}" fill="#6f876b"/></svg>',
 None, None,
 f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">{SPK}<path d="M10.3 5.6C11.2 6.6 11.2 9.4 10.3 10.4M12.3 3.8C14.3 5.8 14.3 10.2 12.3 12.2" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/></svg>',
 f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16">{SPK}<path d="M10.5 6L14.5 10M14.5 6L10.5 10" fill="none" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/></svg>',
 # 14 padlock (owner 8 Nov: locked Weapon class slots must say so clearly), white, tinted by the caller
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M7.5 10.5V7.8a4.5 4.5 0 0 1 9 0v2.7" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/><path fill-rule="evenodd" d="M6 10.5h12a1.5 1.5 0 0 1 1.5 1.5v7.5A1.5 1.5 0 0 1 18 21H6a1.5 1.5 0 0 1-1.5-1.5V12A1.5 1.5 0 0 1 6 10.5zM12 13.6a1.6 1.6 0 0 0-.8 3v1.9h1.6v-1.9a1.6 1.6 0 0 0-.8-3z" fill="#ffffff"/></svg>',
 # 15 radio (team voice card, owner 8 Nov): white, tinted by the caller
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M8 2.5v4.2" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/><rect x="5.5" y="6.5" width="11" height="15" rx="2" fill="none" stroke="#ffffff" stroke-width="1.8"/><rect x="8" y="9" width="6" height="4" rx=".8" fill="#ffffff"/><path d="M8.5 16h5M8.5 18.5h5" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/><path d="M19 9.5c1.2 1.4 1.2 4.6 0 6M21.2 7.6c2.2 2.6 2.2 7.8 0 10.4" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-linecap="round"/></svg>',
 # 16 Discord logo (white), 17 external link arrow (white), 18 AAO285 banner (Server info "About AAO285", 1024x512 stretch)
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#ffffff" d="M19.6 5.3A16.6 16.6 0 0 0 15.5 4l-.5 1a15.3 15.3 0 0 0-6 0l-.5-1a16.6 16.6 0 0 0-4.1 1.3C1.8 9.2 1.1 13 1.4 16.8a16.7 16.7 0 0 0 5 2.5l1.1-1.7a10.8 10.8 0 0 1-1.7-.8l.4-.3a11.9 11.9 0 0 0 10.2 0l.4.3c-.5.3-1.1.6-1.7.8l1.1 1.7a16.6 16.6 0 0 0 5-2.5c.4-4.4-.7-8.2-2.9-11.5zM8.8 14.5c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2zm6.4 0c-1 0-1.8-.9-1.8-2s.8-2 1.8-2 1.8.9 1.8 2-.8 2-1.8 2z"/></svg>',
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M9 5h10v10M19 5L6 18" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
 None,
 # 19 check mark (Deathmatch Selected / Joined, design png/deathmatch 23-26), white, tinted by the caller
 '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M4.5 12.5l4.8 4.8L19.5 7" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'
]
SIZE = 64
tmp = Path(tempfile.mkdtemp())
for i, svg in enumerate(svgs):
    name = f'Icon{i}'
    if svg is not None:
        svg = re.sub(r'<svg ', '<svg width="100%" height="100%" preserveAspectRatio="xMidYMid meet" ', svg, count=1)
        svg = re.sub(r' width="\d+" height="\d+"(?= )', '', svg, count=1) if svg.count('width=') > 1 else svg
        html = tmp / f'{name}.html'
        html.write_text(f'<!DOCTYPE html><html><body style="margin:0;background:transparent;overflow:hidden"><div style="width:{SIZE}px;height:{SIZE}px">{svg}</div></body></html>')
        png = tmp / f'{name}.png'
        # own profile (the owner's Chrome may be open); Chrome's exit code after a screenshot is not reliable (teardown watchdog)
        subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', f'--user-data-dir={tmp}/profile', f'--window-size={SIZE},{SIZE}',
                        '--default-background-color=00000000', f'--screenshot={png}', html.as_uri()],
                       check=False, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=90)
        if not png.exists(): raise SystemExit('Chrome did not write ' + str(png))
        im = Image.open(png).convert('RGBA').crop((0, 0, SIZE, SIZE))
    elif i == 18:
        im = Image.open(DESIGN / 'assets/img/aao285-banner.jpg').convert('RGBA').resize((1024, 512), Image.Resampling.LANCZOS)
    elif i == 10:
        im = Image.open(DESIGN / 'assets/icons/aao285-logo.png').convert('RGBA').resize((128, 128), Image.Resampling.LANCZOS)
    else:
        im = Image.new('RGBA', (256, 4))
        for x in range(256):
            a = max(0, 1 - x / (256 * 0.6))
            for y in range(4): im.putpixel((x, y), (255, 255, 255, round(255 * a)))
    im.save(OUT / f'{name}.tga'); im.save(OUT / f'{name}.png')
N = len(svgs)
imports = '\n'.join(f'#exec TEXTURE IMPORT NAME=Icon{i} FILE="Textures\\Icon{i}.tga" GROUP="Icons" MIPS=OFF FLAGS=2' for i in range(N))
defaults = '\n'.join(f" Tex({i})=Texture'AAO285UI.Icons.Icon{i}'" for i in range(N))
uc = f'''// Generated by tools/build-icons.py: Skin 1 icons from design/f1-menu (ids in the generator).
class AAOIcons extends Object;
{imports}
var Texture Tex[{N}];
var FinalBlend Blend[{N}];
static function Draw(Canvas C, int Id, float X, float Y, float W, float H, optional color Tint, optional bool bTint)
{{
 local byte OldStyle;
 local color OldColor;
 if (Id < 0 || Id >= {N} || W <= 0 || H <= 0) return;
 if (default.Blend[Id] == None)
 {{
  default.Blend[Id] = new class'FinalBlend';
  default.Blend[Id].Material = default.Tex[Id];
  default.Blend[Id].FrameBufferBlending = FB_AlphaBlend;
  default.Blend[Id].ZWrite = false;
  default.Blend[Id].ZTest = false;
 }}
 OldStyle = C.Style; OldColor = C.DrawColor;
 C.Style = 1;
 if (bTint) C.DrawColor = Tint;
 else C.DrawColor = class'Canvas'.static.MakeColor(255,255,255,255);
 C.SetPos(X, Y);
 C.DrawTile(default.Blend[Id], W, H, 0, 0, default.Tex[Id].USize, default.Tex[Id].VSize);
 C.Style = OldStyle; C.DrawColor = OldColor;
}}
defaultproperties
{{
{defaults}
}}
'''
(OUT / 'AAOIcons.uc').write_text(uc)
print('Generated', N, 'icons and AAOIcons.uc')
