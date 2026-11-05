"""Bake the supplied flag SVG subset to native textures; reject unsupported geometry."""
from pathlib import Path
import re
import xml.etree.ElementTree as ET
from PIL import Image, ImageDraw
HERE=Path(__file__).resolve().parents[1]
OUT=HERE/'build/type';OUT.mkdir(parents=True,exist_ok=True)
SOURCE=HERE.parents[2]/'design/ingame-ui/assets/flags'
COUNTRY_NAMES = {
    'AT':'Austria', 'BE':'Belgium', 'BR':'Brazil', 'CZ':'Czechia',
    'DE':'Germany', 'FI':'Finland', 'FR':'France', 'GB':'United Kingdom',
    'HU':'Hungary', 'IT':'Italy', 'LT':'Lithuania', 'NL':'Netherlands',
    'PL':'Poland', 'PT':'Portugal', 'RO':'Romania', 'SE':'Sweden',
    'UA':'Ukraine', 'US':'United States',
}
imports=[];defaults=[]
for i,path in enumerate(sorted(SOURCE.glob('*.svg'))):
    root=ET.parse(path).getroot()
    assert root.attrib['viewBox']=='0 0 60 40'
    scale=8
    image=Image.new('RGBA',(60*scale,40*scale));draw=ImageDraw.Draw(image)
    for el in root:
        tag=el.tag.split('}')[-1];a=el.attrib
        n=lambda key,default=0:float(a.get(key,default))*scale
        if tag=='rect':
            draw.rectangle((n('x'),n('y'),n('x')+n('width')-1,n('y')+n('height')-1),fill=a['fill'])
        elif tag=='circle':
            draw.ellipse((n('cx')-n('r'),n('cy')-n('r'),n('cx')+n('r'),n('cy')+n('r')),fill=a['fill'])
        elif tag=='path':
            tokens=re.findall(r'[A-Za-z]|-?\d+(?:\.\d+)?',a['d'])
            paths=[];points=[];j=0;x=y=0
            while j<len(tokens):
                cmd=tokens[j];j+=1
                if cmd=='Z':
                    points.append(points[0]);continue
                if cmd=='M' and points:paths.append(points);points=[]
                if cmd in ('M','L'):x,y=map(float,tokens[j:j+2]);j+=2
                elif cmd=='H':x=float(tokens[j]);j+=1
                elif cmd=='V':y=float(tokens[j]);j+=1
                else:raise ValueError(f'{path}: unsupported path command {cmd}')
                points.append((x*scale,y*scale))
            if points:paths.append(points)
            for points in paths:
                if 'fill' in a:draw.polygon(points,fill=a['fill'])
                if 'stroke' in a:draw.line(points,fill=a['stroke'],width=round(n('stroke-width')),joint='curve')
        else:raise ValueError(f'{path}: unsupported element {tag}')
    # Reference .flag: 18x12 with a 2px corner radius. POT storage, cropped UVs.
    mask=Image.new('L',image.size)
    ImageDraw.Draw(mask).rounded_rectangle((0,0,image.width-1,image.height-1),radius=2/18*image.width,fill=255)
    image.putalpha(mask)
    image=image.resize((54,36),Image.Resampling.LANCZOS)
    texture=Image.new('RGBA',(64,64));texture.paste(image,(0,0))
    name='Flag'+path.stem.upper();texture.save(OUT/(name+'.tga'))
    imports.append(f'#exec TEXTURE IMPORT NAME={name} FILE="Textures\\{name}.tga" GROUP="Flags" MIPS=OFF FLAGS=2')
    defaults.extend([f' Code({i})="{path.stem.upper()}"',f" Atlas({i})=Texture'AAO285UI.Flags.{name}'"])
count=len(defaults)//2
for i,path in enumerate(sorted(SOURCE.glob('*.svg'))):
    defaults.append(f' CountryLabel({i})="{COUNTRY_NAMES[path.stem.upper()]}"')
assert count==18,'Review the flag collection before changing the native lookup'
code='''// Generated from design/ingame-ui/assets/flags. Unknown countries draw nothing.
class AAOFlags extends Object;
'''+ '\n'.join(imports)+f'''
var string Code[{count}];
var string CountryLabel[{count}];
var Texture Atlas[{count}];
var FinalBlend Blend[{count}];
static function string CountryName(string Country)
{{
 local int I;
 for (I=0;I<{count};I++)
  if (default.Code[I] == Caps(Country)) return default.CountryLabel[I];
 return "";
}}
static function bool HasFlag(string Country)
{{
 local int I;
 for (I=0;I<{count};I++) if (default.Code[I] == Caps(Country)) return true;
 return false;
}}
static function bool Draw(Canvas C, string Country, float X, float Y, byte Alpha, optional float W, optional float H)
{{
 local int I;
 local byte OldStyle;
 local color OldColor;
 for (I=0;I<{count};I++) if (default.Code[I] == Caps(Country)) break;
 if (I == {count}) return false;
 if (default.Blend[I] == None)
 {{
  default.Blend[I] = new class'FinalBlend';
  default.Blend[I].Material = default.Atlas[I];
  default.Blend[I].FrameBufferBlending = FB_AlphaBlend;
  default.Blend[I].ZWrite = false;
  default.Blend[I].ZTest = false;
 }}
 OldStyle=C.Style; OldColor=C.DrawColor;
 C.Style=1; C.DrawColor=class'Canvas'.static.MakeColor(255,255,255,Alpha);
 if (W <= 0) W = 18;
 if (H <= 0) H = 12;
 C.SetPos(X,Y); C.DrawTile(default.Blend[I],W,H,0,0,54,36);
 C.Style=OldStyle; C.DrawColor=OldColor;
 return true;
}}
defaultproperties
{{
'''+ '\n'.join(defaults)+'\n}\n'
(OUT/'AAOFlags.uc').write_text(code)
print(f'Generated {count} native flags from supplied SVGs')
