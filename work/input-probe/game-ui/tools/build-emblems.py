"""Bake the supplied scoreboard's SVG team emblems for native UE2 Canvas.
The dynamic round number is intentionally omitted; AAOScore draws real teamScore.
"""
from pathlib import Path
import re
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parents[1]
ROOT = HERE.parents[2]
OUT = HERE / 'build/type'
OUT.mkdir(parents=True, exist_ok=True)
source = (ROOT / 'design/ingame-ui/screens/ingame-01-scoreboard.html').read_text()
emblems = [s for s in re.findall(r'<svg[^>]*>.*?</svg>', source) if 'rounds won' in s]
assert len(emblems) == 2
imports = []
for name, svg in zip(('West', 'East'), emblems):
    size = 512
    scale = size / 100
    polygons = re.findall(r'<polygon points="([^"]+)"', svg)
    outer, inner = [[tuple(float(v) * scale for v in pair.split(','))
                     for pair in points.split()] for points in polygons[:2]]
    stops = re.findall(r'stop-color="#([0-9a-f]+)"', svg)
    colors = [tuple(bytes.fromhex(c)) for c in stops]
    image = Image.new('RGBA', (size, size))
    ImageDraw.Draw(image).polygon(outer, fill='#08090b')
    mask = Image.new('L', (size, size)); ImageDraw.Draw(mask).polygon(inner, fill=255)
    gradient = Image.new('RGBA', (size, size))
    pixels = gradient.load()
    for y in range(size):
        for x in range(size):
            # SVG objectBoundingBox diagonal gradient projected on (1,1).
            t = max(0, min(1, (x / scale + y / scale - 16) / 168))
            pixels[x, y] = tuple(round(a + (b-a)*t) for a,b in zip(*colors)) + (255,)
    image.paste(gradient, (0,0), mask)
    stroke = Image.new('RGBA', (size, size))
    ImageDraw.Draw(stroke).line(inner + [inner[0]], fill=(255,255,255,140),
                               width=round(2.5*scale), joint='curve')
    image = Image.alpha_composite(image, stroke).resize((128,128), Image.Resampling.LANCZOS)
    image.save(OUT / f'Emblem{name}.tga')
    imports.append(f'#exec TEXTURE IMPORT NAME=Emblem{name} FILE="Textures\\Emblem{name}.tga" GROUP="UI" MIPS=OFF FLAGS=2')
# Skin 1 (design/f1-menu): the original menu's cut-corner team badge (octagon, team gradient, dark edge, light inner line).
for name, top, bottom in (('WestAA', (0xc0,0x3a,0x4c), (0x6a,0x18,0x26)), ('EastAA', (0x6c,0x6b,0xc8), (0x35,0x34,0x80))):
    size = 512; cut = 110
    outer = [(cut,0),(size-cut,0),(size,cut),(size,size-cut),(size-cut,size),(cut,size),(0,size-cut),(0,cut)]
    inset = 14; c2 = cut - 6
    inner = [(c2+inset,inset),(size-c2-inset,inset),(size-inset,c2+inset),(size-inset,size-c2-inset),(size-c2-inset,size-inset),(c2+inset,size-inset),(inset,size-c2-inset),(inset,c2+inset)]
    image = Image.new('RGBA', (size, size))
    ImageDraw.Draw(image).polygon(outer, fill=(14,21,19,255))
    mask = Image.new('L', (size, size)); ImageDraw.Draw(mask).polygon(inner, fill=255)
    gradient = Image.new('RGBA', (size, size)); px = gradient.load()
    for y in range(size):
        t = y / (size-1); c = tuple(round(top[k] + (bottom[k]-top[k])*t) for k in range(3)) + (255,)
        for x in range(size): px[x, y] = c
    image.paste(gradient, (0,0), mask)
    stroke = Image.new('RGBA', (size, size))
    ImageDraw.Draw(stroke).line(inner + [inner[0]], fill=(255,255,255,70), width=10, joint='curve')
    image = Image.alpha_composite(image, stroke).resize((128,128), Image.Resampling.LANCZOS)
    image.save(OUT / f'Emblem{name}.tga')
    imports.append(f'#exec TEXTURE IMPORT NAME=Emblem{name} FILE="Textures\\Emblem{name}.tga" GROUP="UI" MIPS=OFF FLAGS=2')
# Role badge geometry and paths are read from the same supplied artboard.
for name, title in [('Squad', 'Squad leader'), ('Fireteam', 'Fireteam leader'), ('Medic', 'Medic')]:
    start = source.index('title="' + title + '"')
    svg = re.search(r'<svg.*?</svg>', source[start:]).group()
    width, height = map(int, re.search(r'width="(\d+)" height="(\d+)"', svg).groups())
    factor = 12
    badge = Image.new('RGBA', (22*factor, 20*factor))
    draw = ImageDraw.Draw(badge)
    draw.rounded_rectangle((0,0,22*factor-1,20*factor-1), radius=4*factor,
                           fill=(0,0,0,64), outline=(255,255,255,56), width=factor)
    for path, fill in re.findall(r'<path d="([^"]+)" fill="([^"]+)"', svg):
        tokens = re.findall(r'[MLHVZ]|-?\d+(?:\.\d+)?', path)
        points = []; x = y = 0; i = 0
        while i < len(tokens):
            command = tokens[i]; i += 1
            if command == 'Z': break
            if command in ('M','L'):
                x, y = float(tokens[i]), float(tokens[i+1]); i += 2
            elif command == 'H': x = float(tokens[i]); i += 1
            elif command == 'V': y = float(tokens[i]); i += 1
            else: raise ValueError('Unsupported reference path command: ' + command)
            points.append(((x + (22-width)/2)*factor, (y + (20-height)/2)*factor))
        draw.polygon(points, fill=fill)
    badge.resize((64,64), Image.Resampling.LANCZOS).save(OUT / f'Role{name}.tga')
    imports.append(f'#exec TEXTURE IMPORT NAME=Role{name} FILE="Textures\\Role{name}.tga" GROUP="UI" MIPS=OFF FLAGS=2')
# Reference death cross has muted ink at full opacity, unlike the faded row data.
# Keep the same RGB in transparent padding to avoid dark bilinear-filter fringes.
cross = Image.new('RGBA', (8,8), (154,163,173,0))
for i in range(7):
    for x in (i,6-i):
        cross.putpixel((x,i),(154,163,173,255))
cross.save(OUT/'DeadCross.tga')
imports.append('#exec TEXTURE IMPORT NAME=DeadCross FILE="Textures\\DeadCross.tga" GROUP="UI" MIPS=OFF FLAGS=2')
# Use the actual launcher brand, not the placeholder from the design.
Image.open(HERE.parent/'launcher/assets/img/aao285-emblem.png').convert('RGBA').resize((128,128), Image.Resampling.LANCZOS).save(OUT/'BrandSquare.tga')
imports.append('#exec TEXTURE IMPORT NAME=BrandSquare FILE="Textures\\BrandSquare.tga" GROUP="UI" MIPS=OFF FLAGS=2')
# Owner's current fallback is the launcher's soldier, not a generated initial.
avatar = Image.open(HERE.parent/'launcher/assets/img/default-avatar.jpg').convert('RGBA').resize((256,256), Image.Resampling.LANCZOS)
mask = Image.new('L', (256,256)); ImageDraw.Draw(mask).rounded_rectangle((0,0,255,255), radius=43, fill=255)
avatar.putalpha(mask)
avatar.resize((128,128), Image.Resampling.LANCZOS).save(OUT/'DefaultAvatar.tga')
imports.append('#exec TEXTURE IMPORT NAME=DefaultAvatar FILE="Textures\\DefaultAvatar.tga" GROUP="UI" MIPS=OFF FLAGS=2')
# Supersampled SVG-equivalent arcs: radius20, stroke4, round caps, 46px viewbox.
# Each cell represents 1% progress; cell100 also supplies the full background track.
import math
atlas=Image.new('RGBA',(1024,512))
for percent in range(101):
    frame=Image.new('RGBA',(256,256)); d=ImageDraw.Draw(frame); scale=256/46
    if percent:
        pts=[((23+20*math.cos(math.radians(-90+3.6*percent*j/(percent*4))))*scale,
              (23+20*math.sin(math.radians(-90+3.6*percent*j/(percent*4))))*scale) for j in range(percent*4+1)]
        d.line(pts,fill='white',width=round(4*scale),joint='curve')
        for x,y in (pts[0],pts[-1]):d.ellipse((x-2*scale,y-2*scale,x+2*scale,y+2*scale),fill='white')
    atlas.paste(frame.resize((64,64),Image.Resampling.LANCZOS),((percent%16)*64,(percent//16)*64))
atlas.save(OUT/'RankedRing.tga')
imports.append('#exec TEXTURE IMPORT NAME=RankedRing FILE="Textures\\RankedRing.tga" GROUP="UI" MIPS=OFF FLAGS=2')
uc = '''// Generated from the owner's scoreboard reference SVGs. No mock round values.
class AAOArt extends Object;
''' + '\n'.join(imports) + '''
var FinalBlend TeamBlend[4], RoleBlend[3];
var FinalBlend DeadBlend, BrandBlend, AvatarBlend, RingBlend;
static function DrawRankedRing(Canvas C, float X, float Y, float Progress, color Tint)
{
 local byte OldStyle;
 local color OldColor;
 local int Frame;
 if (default.RingBlend == None)
 {
  default.RingBlend = new class'FinalBlend';
  default.RingBlend.Material = Texture'AAO285UI.UI.RankedRing';
  default.RingBlend.FrameBufferBlending = FB_AlphaBlend;
  default.RingBlend.ZWrite = false;
  default.RingBlend.ZTest = false;
 }
 OldStyle=C.Style; OldColor=C.DrawColor; C.Style=1;
 C.DrawColor=class'Canvas'.static.MakeColor(255,255,255,20);
 C.SetPos(X,Y); C.DrawTile(default.RingBlend,46,46,256,384,64,64);
 Frame=Clamp(int(Progress*100+0.5),0,100);
 if (Frame>0)
 {
  C.DrawColor=Tint; C.SetPos(X,Y);
  C.DrawTile(default.RingBlend,46,46,(Frame%16)*64,(Frame/16)*64,64,64);
 }
 C.Style=OldStyle; C.DrawColor=OldColor;
}

static function DrawBrand(Canvas C, float X, float Y, float Size)
{
 local byte OldStyle;
 local color OldColor;
 if (default.BrandBlend == None)
 {
  default.BrandBlend = new class'FinalBlend';
  default.BrandBlend.Material = Texture'AAO285UI.UI.BrandSquare';
  default.BrandBlend.FrameBufferBlending = FB_AlphaBlend;
  default.BrandBlend.ZWrite = false;
  default.BrandBlend.ZTest = false;
 }
 OldStyle=C.Style; OldColor=C.DrawColor;
 C.Style=1; C.DrawColor=class'Canvas'.static.MakeColor(255,255,255,255);
 C.SetPos(X,Y); C.DrawTile(default.BrandBlend,Size,Size,0,0,128,128);
 C.Style=OldStyle; C.DrawColor=OldColor;
}
static function DrawDefaultAvatar(Canvas C, float X, float Y, float Size)
{
 local byte OldStyle;
 local color OldColor;
 if (default.AvatarBlend == None)
 {
  default.AvatarBlend = new class'FinalBlend';
  default.AvatarBlend.Material = Texture'AAO285UI.UI.DefaultAvatar';
  default.AvatarBlend.FrameBufferBlending = FB_AlphaBlend;
  default.AvatarBlend.ZWrite = false;
  default.AvatarBlend.ZTest = false;
 }
 OldStyle=C.Style; OldColor=C.DrawColor;
 C.Style=1; C.DrawColor=class'Canvas'.static.MakeColor(255,255,255,255);
 C.SetPos(X,Y); C.DrawTile(default.AvatarBlend,Size,Size,0,0,128,128);
 C.Style=OldStyle; C.DrawColor=OldColor;
}
static function DrawDeadCross(Canvas C, float X, float Y)
{
 local byte OldStyle;
 local color OldColor;
 if (default.DeadBlend == None)
 {
  default.DeadBlend = new class'FinalBlend';
  default.DeadBlend.Material = Texture'AAO285UI.UI.DeadCross';
  default.DeadBlend.FrameBufferBlending = FB_AlphaBlend;
  default.DeadBlend.ZWrite = false;
  default.DeadBlend.ZTest = false;
 }
 OldStyle=C.Style; OldColor=C.DrawColor;
 C.Style=1;
 C.DrawColor=class'Canvas'.static.MakeColor(255,255,255,255);
 C.SetPos(X,Y);
 C.DrawTile(default.DeadBlend,7,7,0,0,7,7);
 C.Style=OldStyle; C.DrawColor=OldColor;
}

static function DrawRole(Canvas C, int RoleIndex, float X, float Y, byte Alpha)
{
 local byte OldStyle;
 local color OldColor;
 RoleIndex = Clamp(RoleIndex, 0, 2);
 if (default.RoleBlend[RoleIndex] == None)
 {
  default.RoleBlend[RoleIndex] = new class'FinalBlend';
  if (RoleIndex == 0) default.RoleBlend[RoleIndex].Material = Texture'AAO285UI.UI.RoleSquad';
  else if (RoleIndex == 1) default.RoleBlend[RoleIndex].Material = Texture'AAO285UI.UI.RoleFireteam';
  else default.RoleBlend[RoleIndex].Material = Texture'AAO285UI.UI.RoleMedic';
  default.RoleBlend[RoleIndex].FrameBufferBlending = FB_AlphaBlend;
  default.RoleBlend[RoleIndex].ZWrite = false;
  default.RoleBlend[RoleIndex].ZTest = false;
 }
 OldStyle = C.Style; OldColor = C.DrawColor;
 C.Style = 1;
 C.DrawColor = class'Canvas'.static.MakeColor(255,255,255,Alpha);
 C.SetPos(X,Y);
 C.DrawTile(default.RoleBlend[RoleIndex],22,20,0,0,64,64);
 C.Style = OldStyle; C.DrawColor = OldColor;
}
// Skin 1 (original AA look) draws the cut-corner badge instead of the shield (Team 2 / 3 = West / East badge).
static function DrawTeam(Canvas C, int Team, float X, float Y, float Size)
{
 local byte OldStyle;
 local color OldColor;
 Team = Clamp(Team, 0, 3);
 if (default.TeamBlend[Team] == None)
 {
  default.TeamBlend[Team] = new class'FinalBlend';
  if (Team == 0) default.TeamBlend[Team].Material = Texture'AAO285UI.UI.EmblemWest';
  else if (Team == 1) default.TeamBlend[Team].Material = Texture'AAO285UI.UI.EmblemEast';
  else if (Team == 2) default.TeamBlend[Team].Material = Texture'AAO285UI.UI.EmblemWestAA';
  else default.TeamBlend[Team].Material = Texture'AAO285UI.UI.EmblemEastAA';
  default.TeamBlend[Team].FrameBufferBlending = FB_AlphaBlend;
  default.TeamBlend[Team].ZWrite = false;
  default.TeamBlend[Team].ZTest = false;
 }
 OldStyle = C.Style;
 OldColor = C.DrawColor;
 C.Style = 1;
 C.DrawColor = class'Canvas'.static.MakeColor(255,255,255,255);
 C.SetPos(X, Y);
 C.DrawTile(default.TeamBlend[Team], Size, Size, 0, 0, 128, 128);
 C.Style = OldStyle;
 C.DrawColor = OldColor;
}
'''
(OUT / 'AAOArt.uc').write_text(uc)
print('Generated native team emblems from supplied reference')
