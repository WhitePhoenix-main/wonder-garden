"""Separate the clouded shore and bilingual sign from the 562 x 1033 reference."""
import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

parser = argparse.ArgumentParser()
parser.add_argument("reference", type=Path)
source = Image.open(parser.parse_args().reference).convert("RGB")
if source.size != (562, 1033):
    raise ValueError("Expected the 562 x 1033 shore artwork")
root = Path(__file__).resolve().parents[1] / "public/art/cozy-premium"
scene = source.copy()

# Estimate the pale sky under each glyph from its immediate surroundings,
# then separate the original lettering without a rectangle of baked-in sky.
sign_box = (48, 302, 307, 491)
sign = source.crop(sign_box)
rgb = np.asarray(sign, dtype=float)
ink = (rgb[:, :, 0] < 182) & (rgb[:, :, 1] < 183)
mask = Image.fromarray(np.uint8(ink)*255).filter(ImageFilter.MaxFilter(5))
known = Image.fromarray(255-np.asarray(mask))
weighted = Image.composite(sign, Image.new("RGB", sign.size), known)
weights = np.asarray(known.filter(ImageFilter.GaussianBlur(8)), dtype=float)
sky = np.asarray(weighted.filter(ImageFilter.GaussianBlur(8)), dtype=float)*255/np.maximum(weights, 1)[:,:,None]
sky = np.clip(sky, 0, 255)
# Include the pale highlight around the original lettering in the repair.
# Diffuse the surrounding clouds through the masked strokes at several scales.
repair=np.asarray(mask.filter(ImageFilter.MaxFilter(13)))>0
restored=rgb.copy()
for divisor in (8,4,2,1):
    size=tuple(max(1,round(n/divisor)) for n in sign.size)
    active=np.asarray(Image.fromarray(repair).resize(size))
    boundary=np.asarray(sign.resize(size),dtype=float)
    values=np.asarray(Image.fromarray(np.uint8(restored)).resize(size),dtype=float)
    values[~active]=boundary[~active]
    for _ in range(90):
        padded=np.pad(values,((1,1),(1,1),(0,0)),mode="edge")
        mean=(padded[:-2,1:-1]+padded[2:,1:-1]+padded[1:-1,:-2]+padded[1:-1,2:])*.25
        values[active]=mean[active]
    restored=np.asarray(Image.fromarray(np.uint8(values)).resize(sign.size,Image.Resampling.BICUBIC))
scene.paste(Image.fromarray(restored), sign_box[:2], Image.fromarray(repair))
alpha = np.clip(np.mean(sky-rgb, axis=2)/120, 0, 1)*np.asarray(mask)/255
color = (rgb-sky*(1-alpha[:,:,None]))/np.maximum(alpha[:,:,None],.001)
title = Image.fromarray(np.uint8(np.clip(color, 0, 255))).convert("RGBA")
title.putalpha(Image.fromarray(np.uint8(alpha*255)))
title.save(root/"ui/garden-shore-title.webp", lossless=True)
ornament = title.copy()
ImageDraw.Draw(ornament).rectangle((0,55,259,146), fill=(0,0,0,0))
ornament.save(root/"ui/garden-shore-ornament.webp", lossless=True)

# The game draws both bridge states independently at this landing.
# Repaint the full area behind the old post, including its soft cast shadow.
# Sampling above and below the whole landing avoids tracing the post in the fog.
cover = Image.new("L",source.size)
ImageDraw.Draw(cover).polygon([(-15,566),(100,566),(121,608),(116,697),
    (105,754),(48,765),(-15,751)],fill=255)
cover=cover.filter(ImageFilter.GaussianBlur(5))
under=scene.copy()
pixels=np.asarray(scene.filter(ImageFilter.GaussianBlur(9)))
t=np.linspace(0,1,206)[:,None,None]
cloud=((1-t)*pixels[555,:125]+t*pixels[765,:125]).astype("uint8")
under.paste(Image.fromarray(cloud),(0,555))
bank = Image.new("L",source.size)
ImageDraw.Draw(bank).polygon([(109,630),(150,613),(151,752),(102,755),(79,735),(80,697),(89,652)],fill=255)
under.paste(source.crop((113,619,196,760)),(76,627),bank.crop((76,627,159,768)).filter(ImageFilter.GaussianBlur(3)))
scene.paste(under,mask=cover)

# Keep the entire painted path, lilac clouds and sakura at their native
# proportions. Extend only the surrounding sky past the edges of the crop.
core = scene.crop((0,0,550,1033))
left,right,top,bottom = 210,235,90,110
padded = np.pad(np.asarray(core), ((top,bottom),(left,right),(0,0)), mode="edge")
# Widen the cloud veil without extending individual edge pixels into streaks.
distance_y,distance_x=np.indices(padded.shape[:2])
outside=np.maximum.reduce([left-distance_x,distance_x-left-core.width+1,
                           top-distance_y,distance_y-top-core.height+1])
extension_alpha=np.uint8(np.clip(outside/40,0,1)*255)
extended=Image.fromarray(padded)
layer=Image.composite(extended.filter(ImageFilter.GaussianBlur(38)),extended,
                      Image.fromarray(extension_alpha)).convert("RGBA")
y,x = np.indices(padded.shape[:2])
def smooth(value):
    t = np.clip(value,0,1)
    return t*t*(3-2*t)
wind=38*np.sin(y/93)+19*np.sin(y/47)
a = smooth((x+wind)/(left+28))*smooth((layer.width-1-x-wind)/(right+36))
a *= smooth(y/top)*smooth((layer.height-1-y)/bottom)
# Fade fully before the padding ends, regardless of local wisps.
a *= smooth(x/52)*smooth((layer.width-1-x)/52)
layer.putalpha(Image.fromarray(np.uint8(255*a)))
layer.save(root/"world/garden-valley-bank.webp",lossless=True,method=5)

# Mirror an unobstructed patch of the painted clouds into a seamless sky tile.
patch=source.crop((248,777,550,1001))
band=Image.new("RGB",(patch.width*2,patch.height))
band.paste(patch)
band.paste(patch.transpose(Image.Transpose.FLIP_LEFT_RIGHT),(patch.width,0))
clouds=Image.new("RGB",(band.width,band.height*2))
clouds.paste(band)
clouds.paste(band.transpose(Image.Transpose.FLIP_TOP_BOTTOM),(0,band.height))
clouds.save(root/"world/garden-horizon-mist.webp",quality=92)
