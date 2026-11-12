"""Native nine-slice button textures. No browser surface or external assets."""
from pathlib import Path
from PIL import Image, ImageDraw
OUT = Path(__file__).resolve().parents[1] / 'build/type'
OUT.mkdir(parents=True, exist_ok=True)
# Existing AAOMenuStyle palette: normal, focused/pressed, active tab, disabled.
PALETTE = [((255,255,255,18),(255,255,255,36)),
           ((217,164,65,41),(255,255,255,36)),
           ((217,164,65,41),(217,164,65,115)),
           ((255,255,255,9),(255,255,255,18)),
           ((14,16,19,178),(255,255,255,20)),
           ((14,16,19,178),(255,255,255,20))]
# White alpha masks are tinted by the Canvas for scoreboard surfaces.
PALETTE += [((255,255,255,255),(255,255,255,0))] * 5
# Exit action: reference red outline, keeping the shared normal/focused fills.
PALETTE += [((255,255,255,18),(224,96,90,115)),
            ((217,164,65,41),(224,96,90,115))]
# Scoreboard: rgba(14,16,19,.75) (owner, 6 Nov 2026: .45 was too transparent; the game under it stays undimmed), inset white outline at .09.
PALETTE += [((14,16,19,190),(255,255,255,23))]
RADII = [6,6,6,6,10,12,4,6,8,12,14,6,6,14]
# ---- Skin 1: the original America's Army menu look (design/f1-menu/README.md, colours sampled from the 2.8.5 menu) ----
# A fill given as a list of (position, rgba) stops is a vertical gradient (the bevel); 'hi' is the one-pixel light top edge.
def bevel(top, upper, lower, bottom, alpha=255):
    return [(0.0, top+(alpha,)), (0.46, upper+(alpha,)), (0.54, lower+(alpha,)), (1.0, bottom+(alpha,))]
GREEN = [
 (bevel((0x24,0x43,0x3a),(0x20,0x39,0x2f),(0x1a,0x2d,0x29),(0x16,0x25,0x23)), (0x3d,0x4d,0x46,255), 3, 32, (168,198,156,72)),   # 14 button / tab / header bar
 (bevel((0x2b,0x50,0x45),(0x26,0x45,0x3a),(0x1f,0x36,0x30),(0x1b,0x2c,0x29)), (0x4b,0x61,0x56,255), 3, 32, (168,198,156,90)),   # 15 focused / hover
 (bevel((0x33,0x64,0x4f),(0x2a,0x51,0x41),(0x20,0x39,0x2f),(0x1b,0x30,0x2a)), (0x4f,0x6f,0x5f,255), 3, 32, (168,198,156,110)),  # 16 selected tab / primary / checked
 (bevel((0x24,0x43,0x3a),(0x20,0x39,0x2f),(0x1a,0x2d,0x29),(0x16,0x25,0x23),130), (0x3d,0x4d,0x46,110), 3, 32, (168,198,156,30)), # 17 disabled
 ((17,25,22,153), (168,198,156,41), 8, 32, None),    # 18 panel rgba(17,25,22,.60): the original AA panel lets ~40 % of the game through (measured on design/f1-menu/reference, owner 8 Nov)
 ((6,10,9,158), (168,198,156,20), 4, 32, None),      # 19 list well rgba(6,10,9,.62)
 ((12,18,16,178), (168,198,156,31), 6, 32, None),    # 20 tab strip / footer bar
 ((15,22,20,247), (168,198,156,56), 8, 32, None),    # 21 player card rgba(15,22,20,.97): never shows rows through
 ((217,177,52,41), (217,177,52,160), 4, 32, None),   # 22 gold outline (local player row, "your slot", your team)
 # design_8: square tabs glued to the corner (1 px gap), the boxes of the Class column, strips
 (bevel((0x24,0x43,0x3a),(0x20,0x39,0x2f),(0x1a,0x2d,0x29),(0x16,0x25,0x23)), (0x3d,0x4d,0x46,255), 1, 32, (168,198,156,72)),   # 23 square tab
 (bevel((0x2b,0x50,0x45),(0x26,0x45,0x3a),(0x1f,0x36,0x30),(0x1b,0x2c,0x29)), (0x4b,0x61,0x56,255), 1, 32, (168,198,156,90)),   # 24 square tab focused
 (bevel((0x33,0x64,0x4f),(0x2a,0x51,0x41),(0x20,0x39,0x2f),(0x1b,0x30,0x2a)), (0x4f,0x6f,0x5f,255), 1, 32, (168,198,156,110)),  # 25 square tab selected
 ((0x1c,0x1d,0x18,255), (0x6f,0x7a,0x6c,255), 3, 16, None),   # 26 class box (R / AR / S, medic)
 ((4,7,6,191), (163,195,138,115), 3, 16, None),               # 27 position icon box
 ((255,255,255,0), (255,255,255,255), 3, 16, None),           # 28 white ring, tinted (distinction outline)
 ((6,10,9,191), (6,10,9,0), 1, 16, None),                     # 29 "more players below" strip, vote strip
 ((0x14,0x12,0x0c,255), (0x14,0x12,0x0c,255), 3, 16, None),   # 30 distinction box fill
 ((0x0d,0x14,0x12,255), (0x6f,0x7a,0x6c,255), 3, 16, None),   # 31 check box / select field
 # the TRACKER tab (owner 13 Nov 2026: "w zlotym przycisku ... pasujacym do reszty"): the same square bevel in gold
 (bevel((0xc4,0x9c,0x30),(0xad,0x86,0x25),(0x8e,0x6b,0x1a),(0x76,0x58,0x14)), (0xe3,0xc3,0x5e,255), 1, 32, (255,236,170,120)),  # 32 gold tab
 (bevel((0xd6,0xad,0x3a),(0xbf,0x96,0x2c),(0x9f,0x79,0x20),(0x86,0x65,0x18)), (0xf0,0xd4,0x78,255), 1, 32, (255,240,185,150)),  # 33 gold tab focused
 (bevel((0xe6,0xbd,0x45),(0xd0,0xa5,0x34),(0xb0,0x88,0x26),(0x96,0x72,0x1c)), (0xff,0xe6,0x96,255), 1, 32, (255,246,205,180)),  # 34 gold tab selected
]
for fill,edge,radius,size,hi in GREEN:
    PALETTE.append((fill,edge)); RADII.append(radius)
# ---- The original frames, 1:1 (owner 12 Nov 2026: "bordery takie same jak w oryginale ... przeswity, odcienie jeden
# do jeden"). Measured pixel by pixel on design/f1-menu/reference/original-team.png and original-scoreboard.png:
#  - the OUTER frame (page panel, bottom bar): three 1 px lines from the outside in - dark green, grey sheen, near
#    black - around a fill that lets about half of the game through: rgba(23,33,27,.53) (wall 3b3d3b -> 282e2a,
#    ground 766e60 -> 42453c solve to alpha .53);
#  - the INNER box (team band, score list, wells): dark olive line, then a light line (bright on top / left, dimmer
#    at the bottom / right), around a fill of rgba(31,33,31,.80) on top of the outer frame (282e2a -> 212421,
#    42453c -> 262924): inside a section only about 10 % of the game shows.
# Square corners as in the original. Each ring is (left, top, right, bottom).
FRAMES = {
 18: ((23,33,27,135), [((0x2a,0x37,0x2d),(0x1c,0x29,0x1f),(0x23,0x31,0x27),(0x29,0x35,0x2b)),
                        ((0x55,0x5d,0x57),(0x64,0x6e,0x66),(0x38,0x45,0x3d),(0x31,0x37,0x32)),
                        ((0x1c,0x1d,0x1e),(0x1a,0x18,0x1b),(0x24,0x26,0x28),(0x1a,0x1c,0x1c))]),
 19: ((31,33,31,204), [((0x31,0x32,0x1c),(0x31,0x32,0x1c),(0x31,0x32,0x1c),(0x31,0x32,0x1c)),
                        ((0xb4,0xba,0x9e),(0xb9,0xbe,0xa3),(0x6a,0x68,0x4e),(0x5d,0x5b,0x42))]),
 20: ((23,33,27,135), [((0x2a,0x37,0x2d),(0x1c,0x29,0x1f),(0x23,0x31,0x27),(0x29,0x35,0x2b)),
                        ((0x55,0x5d,0x57),(0x64,0x6e,0x66),(0x38,0x45,0x3d),(0x31,0x37,0x32)),
                        ((0x1c,0x1d,0x1e),(0x1a,0x18,0x1b),(0x24,0x26,0x28),(0x1a,0x1c,0x1c))]),
}
def frame_image(size, fill, rings):
    im = Image.new('RGBA', (size,size), fill); d = ImageDraw.Draw(im)
    for k,(l,t,r,b) in enumerate(rings):
        lo, hi = k, size-1-k
        d.line((lo,lo,hi,lo), fill=t+(255,)); d.line((lo,hi,hi,hi), fill=b+(255,))
        d.line((lo,lo,lo,hi), fill=l+(255,)); d.line((hi,lo,hi,hi), fill=r+(255,))
        # corners: top-left takes the top colour, bottom-right the bottom one (as the original's bevel)
        im.putpixel((lo,lo), t+(255,)); im.putpixel((hi,hi), b+(255,))
    return im
HIGHLIGHT = {14+i: g[4] for i,g in enumerate(GREEN)}
SIZES = {14+i: g[3] for i,g in enumerate(GREEN)}
# Uniform native page background, kept separate from the panel alpha: fully clear (owner, 6 Nov 2026: no dimming of the game).
Image.new('RGBA', (2,2), (6,7,9,0)).save(OUT/'SceneDim.tga')
imports = ['#exec TEXTURE IMPORT NAME=SceneDim FILE="Textures\\SceneDim.tga" GROUP="Chrome" MIPS=OFF FLAGS=2']
defaults = []
for i,(fill,edge) in enumerate(PALETTE):
    scale=8
    radius=RADII[i]; size=SIZES.get(i, 16 if i<4 or i in (11,12) else 32)
    if i in FRAMES:
        radius=4   # the nine-slice corner keeps the lines; the frame itself has square corners
        result=frame_image(size,*FRAMES[i])
        result.save(OUT/f'Chrome{i}.tga');result.save(OUT/f'Chrome{i}.png')
        imports.append(f'#exec TEXTURE IMPORT NAME=Chrome{i} FILE="Textures\\Chrome{i}.tga" GROUP="Chrome" MIPS=OFF FLAGS=2')
        defaults.append(f" Radius({i})={radius}")
        defaults.append(f" TextureSize({i})={size}")
        defaults.append(f" Atlas({i})=Texture'AAO285UI.Chrome.Chrome{i}'")
        continue
    outer=Image.new('L',(size*scale,size*scale)); inner=outer.copy()
    ImageDraw.Draw(outer).rounded_rectangle((0,0,size*scale-1,size*scale-1),radius=radius*scale,fill=255)
    ImageDraw.Draw(inner).rounded_rectangle((scale,scale,(size-1)*scale-1,(size-1)*scale-1),radius=(radius-1)*scale,fill=255)
    from PIL import ImageChops
    ring=ImageChops.subtract(outer,inner)
    if isinstance(fill,list):
        # vertical bevel gradient: the nine-slice stretches the middle band, a linear gradient survives that
        base=Image.new('RGBA',outer.size); px=base.load(); H=outer.size[1]
        for y in range(H):
            t=y/(H-1); a,b=fill[0],fill[-1]
            for j in range(len(fill)-1):
                if fill[j][0]<=t<=fill[j+1][0]: a,b=fill[j],fill[j+1]; break
            f=0 if b[0]==a[0] else (t-a[0])/(b[0]-a[0]); c=tuple(round(a[1][k]+(b[1][k]-a[1][k])*f) for k in range(4))
            for x in range(outer.size[0]): px[x,y]=c
        alpha=ImageChops.multiply(outer,base.getchannel('A')); base.putalpha(alpha)
        hi=HIGHLIGHT.get(i)
        if hi:
            line=Image.new('RGBA',outer.size,hi); m=Image.new('L',outer.size,0)
            ImageDraw.Draw(m).rectangle((scale,scale,outer.size[0]-scale-1,2*scale-1),fill=255)
            line.putalpha(ImageChops.multiply(ImageChops.multiply(m,inner),Image.new('L',outer.size,hi[3])))
            base=Image.alpha_composite(base,line)
    else:
        base=Image.new('RGBA',outer.size,fill);base.putalpha(outer.point(lambda a:a*fill[3]//255))
    border=Image.new('RGBA',outer.size,edge);border.putalpha(ring.point(lambda a:a*edge[3]//255))
    # BOX preserves the fixed corner extent; no filter ringing into stretch regions.
    result=Image.alpha_composite(base,border).resize((size,size),Image.Resampling.BOX)
    result.save(OUT/f'Chrome{i}.tga');result.save(OUT/f'Chrome{i}.png')
    imports.append(f'#exec TEXTURE IMPORT NAME=Chrome{i} FILE="Textures\\Chrome{i}.tga" GROUP="Chrome" MIPS=OFF FLAGS=2')
    defaults.append(f" Radius({i})={radius}")
    defaults.append(f" TextureSize({i})={size}")
    defaults.append(f" Atlas({i})=Texture'AAO285UI.Chrome.Chrome{i}'")
code='''// Generated by tools/build-chrome.py. Fixed-radius native nine-slice surfaces.
class AAOChrome extends Object;
'''+ '\n'.join(imports)+'''
var Texture Atlas[NPAL];
var FinalBlend Blend[NPAL], SceneBlend;
var int Radius[NPAL], TextureSize[NPAL];
// Panel opacity (AAOScore.Glass, owner 12 Nov 2026): the menu surfaces (18 panel, 19 list well, 20 strip) are drawn again over themselves with this alpha
// (0..255) and once more with the rest (256..510): 0 = 60 % dark as before, 128 = 72 %, 255 = 84 %, 510 = 94 %.
var int Extra;
static function Material SceneBackground()
{
 if (default.SceneBlend == None)
 {
  default.SceneBlend = new class'FinalBlend';
  default.SceneBlend.Material = Texture'AAO285UI.Chrome.SceneDim';
  default.SceneBlend.FrameBufferBlending = FB_AlphaBlend;
  default.SceneBlend.ZWrite = false;
  default.SceneBlend.ZTest = false;
 }
 return default.SceneBlend;
}

static function Draw(Canvas C, int Index, float X, float Y, float W, float H, optional bool bTint, optional color Tint)
{
 DrawPass(C, Index, X, Y, W, H, bTint, Tint);
 if (Index >= 18 && Index <= 20 && !bTint && default.Extra > 0)  // page panel, list well, tab strip / footer
 {
  DrawPass(C, Index, X, Y, W, H, true, class'Canvas'.static.MakeColor(255,255,255,Min(default.Extra,255)));
  if (default.Extra > 255) DrawPass(C, Index, X, Y, W, H, true, class'Canvas'.static.MakeColor(255,255,255,default.Extra - 255));
 }
}
static function DrawPass(Canvas C, int Index, float X, float Y, float W, float H, optional bool bTint, optional color Tint)
{
 local int Row, Col;
 local float DX, DY, DW, DH, U, V, UW, VH, R, SR, Middle;
 local byte SavedStyle;
 local color SavedColor;
 if (W <= 0 || H <= 0) return;
 Index = Clamp(Index,0,NPAL-1);
 if (default.Blend[Index] == None)
 {
  default.Blend[Index] = new class'FinalBlend';
  default.Blend[Index].Material = default.Atlas[Index];
  default.Blend[Index].FrameBufferBlending = FB_AlphaBlend;
  default.Blend[Index].ZWrite = false;
  default.Blend[Index].ZTest = false;
 }
 SavedStyle = C.Style; SavedColor = C.DrawColor;
 C.Style = 1;
 if (bTint) C.DrawColor = Tint;
 else C.DrawColor = class'Canvas'.static.MakeColor(255,255,255,255);
 SR = default.Radius[Index];
 Middle = default.TextureSize[Index] - 2*SR;
 R = FMin(SR,FMin(W,H)/2);
 for (Row=0;Row<3;Row++)
 {
  if (Row==0) { DY=Y; DH=R; V=0; VH=SR; }
  else if (Row==1) { DY=Y+R; DH=H-2*R; V=SR; VH=Middle; }
  else { DY=Y+H-R; DH=R; V=SR+Middle; VH=SR; }
  for (Col=0;Col<3;Col++)
  {
   if (Col==0) { DX=X; DW=R; U=0; UW=SR; }
   else if (Col==1) { DX=X+R; DW=W-2*R; U=SR; UW=Middle; }
   else { DX=X+W-R; DW=R; U=SR+Middle; UW=SR; }
   if (DW>0 && DH>0)
   {
    C.SetPos(DX,DY);
    C.DrawTile(default.Blend[Index],DW,DH,U,V,UW,VH);
   }
  }
 }
 C.Style = SavedStyle; C.DrawColor = SavedColor;
}
defaultproperties
{
'''+ '\n'.join(defaults)+'\n}\n'
code=code.replace('NPAL-1',str(len(PALETTE)-1)).replace('NPAL',str(len(PALETTE)))
(OUT/'AAOChrome.uc').write_text(code)
print('Generated',len(PALETTE),'native chrome textures and AAOChrome.uc')
