"""Bake the supplied fonts into alpha textures for the original UE2 Canvas.
Run with Pillow, fonttools and brotli installed. No browser overlay or system fonts.
Outputs are build artifacts; sources remain the owner's bundled WOFF2 files.
"""
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
import json

HERE = Path(__file__).resolve().parents[1]
ROOT = HERE.parents[2]
ASSETS = ROOT / 'design/ingame-ui/assets/fonts'
OUT = HERE / 'build/type'
OUT.mkdir(parents=True, exist_ok=True)
STYLES = [('Body', 'inter-latin-500-normal', 14),
          ('BodyCompact', 'inter-latin-500-normal', 13),
          ('Numbers', 'ibm-plex-mono-latin-500-normal', 14),
          ('NumbersCompact', 'ibm-plex-mono-latin-500-normal', 13),
          ('Heading', 'barlow-condensed-latin-700-normal', 24),
          ('Label', 'barlow-condensed-latin-600-normal', 14),
          ('Wins', 'barlow-condensed-latin-700-normal', 58),
          ('WinsCompact', 'barlow-condensed-latin-700-normal', 46),
          ('Tab', 'barlow-condensed-latin-700-normal', 16),
          ('Button', 'barlow-condensed-latin-700-normal', 15),
          ('TabCompact', 'barlow-condensed-latin-700-normal', 14),
          ('ButtonCompact', 'barlow-condensed-latin-700-normal', 13),
          ('ColumnLabel', 'barlow-condensed-latin-600-normal', 11),
          ('CardNumber', str(ROOT/'design/player-card/assets/fonts/ibm-plex-mono-latin-600-normal'), 20),
          ('CardLabel', str(ROOT/'design/player-card/assets/fonts/inter-latin-400-normal'), 12),
          ('CardRank', str(ROOT/'design/player-card/assets/fonts/inter-latin-400-normal'), 13),
          ('CardRankedLabel', 'barlow-condensed-latin-600-normal', 10),
          ('CardLevel', 'barlow-condensed-latin-700-normal', 17),
          ('CardRingNumber', str(ROOT/'design/player-card/assets/fonts/ibm-plex-mono-latin-600-normal'), 19),
          ('CardHonor', str(ROOT/'design/player-card/assets/fonts/ibm-plex-mono-latin-600-normal'), 12),
          # Skin 1 (design/f1-menu, 8 Nov 2026): one set baked at the 1920x1080 root size (19.2 px = 1 rem) and drawn
          # with AAOType.Scale = rem / 19.2, so the whole menu scales like the prototype's clamp() root size.
          ('AATitle', 'barlow-condensed-latin-700-normal', 29),      # 20: 1.5rem titles
          ('AATeam', 'barlow-condensed-latin-700-normal', 24),       # 21: 1.25rem team names, badge numbers
          ('AACol', 'barlow-condensed-latin-700-normal', 14),        # 22: 0.75rem column headers, strips, tags
          ('AABody', 'inter-latin-500-normal', 17),                  # 23: 0.875rem names, text
          ('AANum', 'ibm-plex-mono-latin-500-normal', 17),           # 24: 0.875rem numbers
          ('AANumB', 'ibm-plex-mono-latin-600-normal', 17),          # 25: 0.875rem score / honor
          ('AASmall', 'inter-latin-500-normal', 14),                 # 26: 0.75rem secondary text
          ('AATab', 'barlow-condensed-latin-700-normal', 18),        # 27: 0.9375rem tabs, bottom buttons
          ('AAKbd', 'ibm-plex-mono-latin-600-normal', 13),           # 28: 0.6875rem key hints, class letters
          ('AATime', 'ibm-plex-mono-latin-600-normal', 34),          # 29: 1.75rem clock
          ('AACard', 'barlow-condensed-latin-700-normal', 29),       # 30: card name (same as title, kept separate)
          ('AAStat', 'ibm-plex-mono-latin-600-normal', 24)]          # 31: 1.25rem card / tile numbers
# ASCII covers the English UI. Unsupported player-name glyphs must use the engine font.
FIRST, LAST = 32, 126
manifest = {'first': FIRST, 'last': LAST, 'styles': []}
imports, defaults = [], []
for index, (name, source, size) in enumerate(STYLES):
    f = TTFont(ASSETS / (source + '.woff2'))
    f.flavor = None
    stream = BytesIO(); f.save(stream); stream.seek(0)
    font = ImageFont.truetype(stream, size)
    ascent, descent = font.getmetrics()
    # tight packing (8 Nov 2026): the old 40 px minimum cell and 512 px minimum height made every atlas 1 MB
    cell = max(16, ascent + descent + 4)
    columns = 512 // cell
    rows = (LAST - FIRST + 1 + columns - 1) // columns
    atlas_height = 1 << (max(64, rows * cell) - 1).bit_length()
    atlas = Image.new('RGBA', (512, atlas_height))
    glyphs = []
    for code in range(FIRST, LAST + 1):
        j = code - FIRST
        x, y = (j % columns) * cell, (j // columns) * cell
        # Common baseline preserves all ascenders and descenders without top-alignment jitter.
        tile = Image.new('RGBA', (cell, cell))
        ImageDraw.Draw(tile).text((2, 2 + ascent), chr(code), font=font, fill='white', anchor='ls')
        atlas.paste(tile, (x, y))
        advance = font.getlength(chr(code))
        # Keep one transparent pixel around visible ink for linear filtering.
        bounds = atlas.getchannel('A').crop((x, y, x + cell, y + cell)).getbbox()
        if bounds:
            left, top, right, bottom = bounds
            left, top = max(0, left - 1), max(0, top - 1)
            right, bottom = min(cell, right + 1), min(cell, bottom + 1)
        else:
            left = top = right = bottom = 0
        glyphs.append({'code': code, 'u': x, 'v': y, 'advance': round(advance, 4),
                       'crop': [left, top, right, bottom]})
        sfx, gi = ('', index * 95 + j) if index < 20 else ('2', (index - 20) * 95 + j)
        for prop, value in [('InkX', left), ('InkY', top), ('InkW', right-left), ('InkH', bottom-top)]:
            defaults.append(f'    {prop}{sfx}({gi})={value}')
        defaults.append(f'    Advance{sfx}({gi})={advance:.4f}')
    atlas.save(OUT / (name + '.tga'))
    atlas.save(OUT / (name + '.png'))
    imports.append(f'#exec TEXTURE IMPORT NAME=Type{name} FILE="Textures\\{name}.tga" GROUP="Type" MIPS=OFF FLAGS=2')
    defaults.append(f"    Atlas({index})=Texture'AAO285UI.Type.Type{name}'")
    defaults.append(f'    LineHeight({index})={ascent + descent}')
    defaults.append(f'    Baseline({index})={ascent}')
    defaults.append(f'    CellSize({index})={cell}')
    defaults.append(f'    Columns({index})={columns}')
    manifest['styles'].append({'name': name, 'source': source, 'size': size, 'height': ascent + descent, 'glyphs': glyphs})
(OUT / 'metrics.json').write_text(json.dumps(manifest, indent=2))
uc = '''// Generated by tools/build-type.py from the supplied design fonts.
class AAOType extends Object;
''' + '\n'.join(imports) + '''
// Bounded, collision-checked caches for immutable font metrics and ASCII coverage.
var string CoverageKey[256], WidthKey[256];
var byte CoverageValue[256];
var int WidthFace[256];
var float WidthTracking[256], WidthValue[256];
// Skin 1 draws with a scale (rem / 19.2); 1 everywhere else. Widths are cached unscaled.
var float Scale;
var Texture Atlas[13];
var FinalBlend GlyphBlend[13];
var float Advance[1900], Advance2[1900];
var int InkX[1900], InkY[1900], InkW[1900], InkH[1900];
var int InkX2[1900], InkY2[1900], InkW2[1900], InkH2[1900];
var int LineHeight[13], Baseline[13];
var int CellSize[13], Columns[13];

static function float Adv(int G) { if (G < 1900) return default.Advance[G]; return default.Advance2[G - 1900]; }
static function int GX(int G) { if (G < 1900) return default.InkX[G]; return default.InkX2[G - 1900]; }
static function int GY(int G) { if (G < 1900) return default.InkY[G]; return default.InkY2[G - 1900]; }
static function int GW(int G) { if (G < 1900) return default.InkW[G]; return default.InkW2[G - 1900]; }
static function int GH(int G) { if (G < 1900) return default.InkH[G]; return default.InkH2[G - 1900]; }
static function int TextSlot(string S, int Face)
{
 local int L;
 L = Len(S);
 return (L * 17 + Face * 37 + Asc(Left(S,1)) * 31 +
  Asc(Mid(S,L/2,1)) * 7 + Asc(Right(S,1))) & 255;
}
static function bool Supports(string S)
{
 local int I, N, Slot;
 if (S == "") return true;
 Slot = TextSlot(S,0);
 if (default.CoverageKey[Slot] == S) return default.CoverageValue[Slot] != 0;
 default.CoverageKey[Slot] = S;
 default.CoverageValue[Slot] = 0;
 for (I = 0; I < Len(S); I++)
 {
  N = Asc(Mid(S, I, 1));
  if (N < 32 || N > 126) return false;
 }
 default.CoverageValue[Slot] = 1;
 return true;
}
static function float Width(string S, int Face, optional float Tracking)
{
 local int I, N, Slot;
 local float W;
 Face = Clamp(Face, 0, 12);
 if (S == "") return 0;
 Slot = TextSlot(S,Face);
 if (default.WidthKey[Slot] == S && default.WidthFace[Slot] == Face &&
     default.WidthTracking[Slot] == Tracking) return default.WidthValue[Slot] * default.Scale;
 for (I = 0; I < Len(S); I++)
 {
  N = Clamp(Asc(Mid(S, I, 1)), 32, 126) - 32;
  W += Adv(Face * 95 + N);
 }
 W += FMax(0,Len(S)-1)*Tracking;
 default.WidthKey[Slot] = S;
 default.WidthFace[Slot] = Face;
 default.WidthTracking[Slot] = Tracking;
 default.WidthValue[Slot] = W;
 return W * default.Scale;
}
static function float LH(int Face) { return default.LineHeight[Face] * default.Scale; }
static function Draw(Canvas C, string S, float X, float Y, int Face, color Ink, optional float Tracking)
{
 local int I, N, G;
 local byte OldStyle;
 local color OldColor;
 local float K;
 Face = Clamp(Face, 0, 12);
 K = default.Scale;
 if (K <= 0) K = 1;
 OldStyle = C.Style;
 OldColor = C.DrawColor;
 if (default.GlyphBlend[Face] == None)
 {
  default.GlyphBlend[Face] = new class'FinalBlend';
  default.GlyphBlend[Face].Material = default.Atlas[Face];
  default.GlyphBlend[Face].FrameBufferBlending = FB_AlphaBlend;
  default.GlyphBlend[Face].ZWrite = false;
  default.GlyphBlend[Face].ZTest = false;
 }
 C.Style = 1;
 C.DrawColor = Ink;
 for (I = 0; I < Len(S); I++)
 {
  N = Clamp(Asc(Mid(S, I, 1)), 32, 126) - 32;
  G = Face * 95 + N;
  if (GW(G) > 0)
  {
   C.SetPos(X + (GX(G) - 2) * K, Y + (GY(G) - 2) * K);
   C.DrawTile(default.GlyphBlend[Face], GW(G) * K, GH(G) * K,
    (N % default.Columns[Face]) * default.CellSize[Face] + GX(G),
    (N / default.Columns[Face]) * default.CellSize[Face] + GY(G),
    GW(G), GH(G));
  }
  X += (Adv(G) + Tracking) * K;
 }
 C.Style = OldStyle;
 C.DrawColor = OldColor;
}
defaultproperties
{
    Scale=1
''' + '\n'.join(defaults) + '\n}\n'
uc = uc.replace('[13]', f'[{len(STYLES)}]').replace('Clamp(Face, 0, 12)', f'Clamp(Face, 0, {len(STYLES)-1})')
(OUT / 'AAOType.uc').write_text(uc)
print(f'Generated {len(STYLES)} font atlases, {len(STYLES)*95} glyph metrics and native AAOType.uc:', OUT)
