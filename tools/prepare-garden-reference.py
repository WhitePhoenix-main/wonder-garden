"""Prepare the playable garden layers from the supplied 1672 x 941 artwork."""
import argparse
from io import BytesIO
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

parser = argparse.ArgumentParser()
parser.add_argument("reference", type=Path)
parser.add_argument("--sky-reference", type=Path, help="1082 x 761 garden crop with the pastel sky")
parser.add_argument("--cliff-reference", required=True, type=Path, help="1672 x 941 home view with the deep flowering cliff")
parser.add_argument("--bridge-reference", required=True, type=Path, help="1672 x 941 view of the repaired bridge and far shore")
args = parser.parse_args()
source = Image.open(args.reference).convert("RGB")
if source.size != (1672, 941):
    raise ValueError("Expected the 1672 x 941 garden artboard")
world = Path(__file__).resolve().parents[1] / "public/art/cozy-premium/world"
ui = world.parent / "ui"


def mask(points):
    layer = Image.new("L", source.size)
    ImageDraw.Draw(layer).polygon(points, fill=255)
    return layer.filter(ImageFilter.GaussianBlur(.55))

def export(name, layer, box, alpha):
    sprite = layer.crop(box).convert("RGBA")
    edge=alpha.crop(box)
    if name in ("greenhouse","flowering-island"):
        # Remove connected exterior sky caught in the cutout. Enclosed blue
        # panes of the greenhouse keep their original colour and opacity.
        if name!="flowering-island":
            rgb=np.asarray(sprite,dtype=int)
            blue=(rgb[:,:,2]>rgb[:,:,0]+30) & (rgb[:,:,2]>rgb[:,:,1]+4)
            open_sky=Image.fromarray(np.uint8(blue | (np.asarray(edge)<20)))
            flood=Image.new("L",(sprite.width+2,sprite.height+2),1)
            flood.paste(open_sky,(1,1))
            ImageDraw.floodfill(flood,(0,0),2)
            edge=Image.fromarray(np.where(np.asarray(flood)[1:-1,1:-1]==2,0,np.array(edge)).astype("uint8"))
        radius=1.75 if name=="flowering-island" else 1.15
        edge=edge.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(radius))
    sprite.putalpha(edge)
    encoded=BytesIO()
    sprite.save(encoded,format="WEBP",lossless=True,method=5)
    target=world/("garden-"+name+".webp")
    if not target.exists() or target.read_bytes()!=encoded.getvalue():
        target.write_bytes(encoded.getvalue())

def coords(data):
    return [tuple(map(int, pair.split(","))) for pair in data.split()]

# Outline masks isolate independently moving objects. Keep the pots with the greenhouse.
glass = coords("365,163 384,145 372,112 391,97 375,91 392,71 375,68 396,51 389,35 410,41 429,23 428,47 448,30 451,20 467,16 475,11 486,17 495,15 498,23 553,32 562,15 579,22 595,12 596,25 611,28 604,36 626,45 609,49 624,61 645,80 647,91 632,98 629,135 640,134 647,120 662,118 673,112 670,130 682,132 677,150 670,166 649,171 637,163 627,166 624,188 600,192 588,182 567,195 509,208 504,215 471,215 454,202 451,217 426,220 420,207 408,205 405,198 378,197 373,186")
stall = coords("861,76 870,71 900,45 895,41 895,35 899,30 906,29 912,31 919,37 1021,62 1027,60 1034,60 1041,64 1044,70 1043,76 1069,87 1068,96 1065,101 1061,102 1057,100 1053,103 1053,144 1066,145 1073,149 1075,160 1078,164 1078,168 1076,171 1076,187 1078,191 1077,196 1075,200 1074,212 1070,216 1062,219 1049,219 1038,216 1031,213 1029,205 1028,198 1021,203 1016,211 1008,214 1007,217 999,221 994,221 981,217 980,212 874,185 866,182 866,173 870,170 870,151 863,147 863,138 871,134 872,94 867,93 861,91 860,86")
leafy = coords("284,312 287,305 295,300 307,297 322,296 330,297 336,300 340,306 347,310 359,313 369,318 376,324 381,331 389,338 395,345 398,352 399,360 398,364 399,369 402,372 403,376 401,380 396,383 390,383 389,377 387,382 382,387 374,391 376,395 385,402 389,407 388,409 384,410 388,414 393,416 395,419 394,423 390,426 384,428 375,428 373,433 371,439 374,442 375,446 372,448 366,447 362,445 361,440 353,441 350,441 352,445 352,449 348,451 342,451 340,448 340,438 332,437 330,433 325,437 320,439 317,438 316,435 317,430 309,429 308,427 310,421 315,414 321,404 324,398 323,395 314,395 305,393 298,390 294,386 292,379 292,372 294,366 298,357 300,348 301,339 300,328 299,320 296,314 293,312 290,312 285,315")
bridge = coords("1163,473 1173,467 1184,468 1193,475 1193,489 1244,505 1292,515 1343,515 1393,509 1422,499 1430,492 1444,493 1454,500 1452,510 1453,561 1444,569 1429,568 1424,562 1393,572 1350,584 1311,588 1267,584 1229,577 1190,561 1166,554")
# Keep the edge pixels and remove the sky between the ropes.
rgb = np.asarray(source, dtype=int)
sky = (rgb[:,:,2] > rgb[:,:,0] + 14) & (rgb[:,:,2] > rgb[:,:,1] - 4)
def cut_sky(alpha):
    arr = np.array(alpha)
    arr[sky] = 0
    return Image.fromarray(arr)

export("greenhouse",source,(362,10,684,222),mask(glass))
stall_alpha=mask(stall)
for opening in ["887,100 891,101 897,100 899,97 900,104 887,111",
                "1011,117 1037,110 1037,133 1032,130 1027,124 1020,122 1011,121"]:
    stall_alpha.paste(0,mask=mask(coords(opening)))
export("stall",source,(855,27,1084,225),stall_alpha)
export("helper",source,(282,294,407,455),mask(leafy))
# Use the unobscured bridge as a separate layer. Sample the wood colour
# within individual silhouettes so the railing holes remain transparent.
shore=Image.open(args.bridge_reference).convert("RGB")
if shore.size!=source.size:
    raise ValueError("Expected a 1672 x 941 repaired bridge reference")
bridge_box=(1011,461,1271,590)
deck=shore.crop(bridge_box).convert("RGBA")
outline=Image.new("L",deck.size)
draw=ImageDraw.Draw(outline)
def deck_polygon(points):
    draw.polygon([(u-bridge_box[0],v-bridge_box[1]) for u,v in coords(points)],fill=255)
deck_polygon("1015,474 1018,468 1027,463 1035,465 1040,471 1040,478 1038,480 1042,484 1042,489 1040,493 1040,505 1042,510 1041,516 1039,519 1039,534 1042,537 1042,542 1038,545 1038,553 1035,559 1024,560 1016,557 1015,544 1012,541 1013,536 1017,534 1017,516 1013,513 1013,508 1017,504 1017,493 1013,488 1013,483 1017,481")
deck_polygon("1035,519 1048,517 1068,526 1088,534 1114,538 1138,540 1160,541 1185,540 1209,537 1233,530 1246,524 1250,558 1240,571 1219,577 1194,584 1166,588 1134,587 1101,582 1070,573 1046,564 1035,557")
deck_polygon("1235,495 1241,489 1249,487 1256,490 1260,496 1260,503 1258,505 1262,510 1262,515 1259,519 1259,528 1262,532 1261,536 1259,539 1259,554 1262,557 1261,562 1258,565 1257,574 1253,578 1245,580 1237,577 1235,571 1235,563 1232,560 1233,555 1236,552 1236,539 1232,535 1232,531 1235,526 1235,518 1231,515 1232,509 1236,506")
solid_wood=np.asarray(outline.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.GaussianBlur(.55)))
deck_polygon("1038,489 1059,499 1083,508 1107,513 1132,517 1158,517 1185,517 1211,511 1238,501 1240,514 1214,523 1185,526 1157,530 1130,527 1103,522 1081,517 1055,508 1038,498")
# Thin vertical ties, knots and the scalloped lower ropes are golden against
# the sky. Colour selection only operates within the span of the handrail.
deck_polygon("1038,490 1057,497 1086,510 1105,509 1111,512 1139,519 1154,515 1161,515 1166,520 1205,515 1208,510 1216,510 1240,501 1238,540 1204,541 1178,545 1142,546 1105,541 1075,534 1040,522")
deck_polygon("1258,507 1263,508 1269,528 1265,529 1258,517")
red,green,blue=np.asarray(deck,dtype=int)[:,:,:3].transpose(2,0,1)
warm=np.clip((red-green-1)/14,0,1)*np.clip((red-blue-6)/20,0,1)
deck_alpha=Image.fromarray(np.maximum(solid_wood,np.uint8(np.asarray(outline.filter(ImageFilter.MaxFilter(3)))*warm)))
deck.putalpha(deck_alpha)
deck.save(world/"garden-bridge.webp",lossless=True)
# The home painting already contains the correct light transmitted through
# the mist. Keep those colours and register its own posts and curved deck.
cliff=Image.open(args.cliff_reference).convert("RGB")
home_box=(1163,462,1432,591)
home_outline=mask(coords("1165,479 1167,470 1174,465 1183,464 1191,470 1194,481 1192,487 1225,499 1260,510 1290,516 1320,518 1345,516 1370,512 1392,504 1397,494 1405,490 1414,492 1420,500 1420,510 1429,523 1429,555 1417,569 1394,575 1360,584 1332,589 1300,589 1270,586 1237,577 1190,561 1166,563"))
mist_deck=cliff.crop(home_box).convert("RGBA")
mist_deck.putalpha(home_outline.crop(home_box).filter(ImageFilter.GaussianBlur(1)))
mist_deck.save(world/"garden-bridge-in-mist.webp",lossless=True)
bridge_cover=mask(bridge).filter(ImageFilter.MaxFilter(5))
bed = coords("409,469 413,462 477,427 484,424 496,425 562,460 568,467 568,497 561,504 552,502 545,514 501,538 489,545 480,541 470,536 437,516 432,507 426,501 415,504 409,498")
export("wood-bed",source,(407,422,570,546),mask(bed))
locked=[(x+81,y+100) for x,y in bed]
export("locked-bed",source,(488,522,651,646),mask(locked))
# Reflect the unobstructed front lip into the rear lip hidden by the crop.
# Keep the original material, front walls and level plaque for each grade.
for name,cx in [("iron-bed",653),("stone-bed",814)]:
    dx=cx-489
    frame=source.copy()
    rim=source.crop((cx-80,465,cx+80,503)).transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    frame.paste(rim.resize((160,44)),(cx-80,421))
    soil=coords("426,466 432,458 479,433 491,431 504,436 549,461 551,467 544,474 494,503 483,503 438,479")
    soil_layer=source.crop((409,425,568,507))
    frame.paste(soil_layer,(409+dx,425),mask(soil).crop((409,425,568,507)))
    export(name,frame,(407+dx,422,570+dx,546),mask([(x+dx,y) for x,y in bed]))
sunflower=coords("756,193 760,181 763,179 762,170 771,164 775,158 780,157 784,163 790,153 798,154 805,162 813,158 821,162 823,168 829,169 830,178 825,185 831,190 829,198 821,200 817,211 807,211 801,219 797,215 800,232 808,221 819,218 815,230 805,238 802,246 808,277 810,281 801,281 795,252 789,238 776,235 768,223 779,224 789,227 796,240 792,215 784,220 777,214 771,214 766,206 758,201")
export("sunflower",source,(754,152,834,284),mask(sunflower))
harvest=Image.new("L",source.size)
ImageDraw.Draw(harvest).ellipse((495,223,547,273),fill=255)
export("harvest",source,(494,222,548,275),harvest.filter(ImageFilter.GaussianBlur(.6)))
# Restore the lawn from the project's clean island painting in a single pass.
# Register a band of uninterrupted turf with the playable field.
terrain=source.copy()
native=Image.open(world/"island_green_asymmetric.png").convert("RGBA")
lawn=Image.new("RGB",source.size)
grass=native.crop((366,272,1245,572)).convert("RGB")
grass=Image.fromarray(np.uint8(np.clip(np.asarray(grass,dtype=float)*[1.04,1.04,.98]+[21,13,4],0,255)))
lawn.paste(grass.resize((1280,575),Image.Resampling.LANCZOS),(40,131))
field=coords("277,355 324,287 406,238 516,208 686,188 794,146 866,200 984,213 1080,240 1160,287 1216,349 1193,402 1164,465 1151,529 1165,592 1113,637 1063,650 932,653 710,657 540,650 447,622 401,567 373,510 304,469 272,407")
terrain.paste(lawn,(0,0),mask(field).filter(ImageFilter.GaussianBlur(7)))
# Keep the visible stones around the west and east edges of the meadow.
for lane in ["264,354 276,298 309,271 350,250 401,229 439,219 450,234 397,250 358,266 323,287 305,312 298,354 286,395 290,429 309,467 337,495 323,506 287,480 265,449 257,411",
             "1074,237 1122,249 1176,277 1218,304 1246,344 1234,394 1209,443 1181,483 1168,479 1188,435 1208,391 1218,347 1195,322 1167,299 1118,272 1066,256"]:
    lane_alpha=np.asarray(mask(coords(lane)).filter(ImageFilter.GaussianBlur(3)))
    clear=255-np.asarray(mask(leafy).filter(ImageFilter.MaxFilter(15)))
    terrain.paste(source,(0,0),Image.fromarray(np.minimum(lane_alpha,clear)))
# Clear the customization plaque while keeping the arch and fountain in the terrain layer.
label=Image.new("L",source.size)
ImageDraw.Draw(label).rounded_rectangle((90,470,293,525),radius=22,fill=255)
# Carry the dappled colour under the bench across the former plaque.
known=255-np.asarray(label)
weights=np.asarray(Image.fromarray(known).filter(ImageFilter.GaussianBlur(24)),dtype=float)
neighbours=Image.composite(source,Image.new("RGB",source.size),Image.fromarray(known))
mean=np.asarray(neighbours.filter(ImageFilter.GaussianBlur(24)),dtype=float)*255/np.maximum(weights,1)[:,:,None]
turf=Image.fromarray(np.uint8(np.clip(.5*np.asarray(lawn)+.5*mean,0,255)))
terrain.paste(turf,(0,0),label.filter(ImageFilter.MaxFilter(13)).filter(ImageFilter.GaussianBlur(3)))
for i,(px,py,w,h) in enumerate([(136,478,26,13),(155,489,29,14),(179,500,31,15),(208,510,32,15)]):
    stone=Image.open(world/f"path_step_{1+i%3}.png").convert("RGBA").resize((w,h),Image.Resampling.LANCZOS)
    terrain.paste(stone,(px,py),stone)

# The full rear hedge has to exist even when the nursery is ruined or the
# helper moves. Use the original uninterrupted treeline, including its alpha.
rear=Image.new("RGBA",source.size)
rear.paste(native.crop((400,0,1410,305)).resize((831,202),Image.Resampling.LANCZOS),(307,60))
y,x=np.indices((source.height,source.width))
def smooth(value):
    t=np.clip(value,0,1)
    return t*t*(3-2*t)
rear_weight=smooth((x-308)/53)*smooth((1133-x)/49)*smooth((254-y)/27)
# Where the old canopy rises above the new one, taper its silhouette in
# height. A horizontal opacity fade here would leave a translucent strip.
rear_alpha=np.asarray(rear.getchannel("A"))/255
cut_height=65+133*rear_weight
trim=smooth((cut_height-y)/4)
exposed=(rear_alpha<.99) & (y<204)
rear_weight=np.where(exposed,trim,rear_weight)
rear_mask=Image.fromarray(np.uint8(255*rear_weight))
rear_lawn=lawn.copy()
rear_lawn.paste(rear,(0,0),rear)
terrain.paste(rear_lawn,(0,0),rear_mask)
# Continue the shore diagonally through the bridge landing. A feathered band
# covers both the near post and the original deck right up to the silhouette.
bank_weight=smooth((x-1143)/24)*smooth((y-438)/27)*smooth((588-y)/30)
bank_mask=Image.fromarray(np.uint8(255*bank_weight))
bank_patch=source.transform(source.size,Image.Transform.AFFINE,
    (1,0,45,0,1,-104),resample=Image.Resampling.BICUBIC)
terrain.paste(bank_patch,(0,0),bank_mask)
island = coords("0,453 16,400 47,358 76,327 99,308 35,340 33,310 51,283 80,262 73,251 94,225 135,208 157,197 194,188 208,176 240,153 277,150 284,129 311,110 344,107 364,91 398,83 650,80 682,89 714,92 736,108 756,97 777,81 802,75 831,83 860,98 1073,109 1102,112 1131,122 1159,142 1195,146 1219,165 1249,173 1263,179 1273,149 1284,155 1299,180 1303,210 1296,232 1318,242 1336,266 1348,294 1346,338 1331,365 1321,391 1294,428 1264,471 1244,514 1222,552 1219,588 1206,626 1187,658 1176,692 1143,722 1100,749 1054,775 1004,793 960,796 928,812 889,807 857,800 831,801 800,813 767,810 741,818 717,814 689,811 653,803 617,808 599,805 574,814 548,806 514,803 472,806 436,795 408,783 387,778 360,752 330,745 312,725 286,714 259,694 243,675 207,655 181,632 152,621 139,596 102,577 74,562 48,547 31,527 19,507")
terrain_alpha=mask(island)
# Chroma key only near the outline, preserving the cool shadows in the cliff.
edge=np.asarray(terrain_alpha.filter(ImageFilter.MinFilter(31)))<255
alpha=np.array(terrain_alpha)
alpha[edge & sky]=0
# Clip the left satellites away from the large island.
ImageDraw.Draw(terrain_alpha).polygon(coords("0,545 41,546 74,549 112,558 146,578 175,602 201,633 234,649 282,675 328,713 349,739 319,742 220,700 0,602"),fill=0)
alpha=np.minimum(alpha,np.asarray(terrain_alpha))
alpha=np.uint8(alpha*(1-rear_weight)+np.asarray(rear.getchannel("A"))*rear_weight)
# Remove the sky in the repaired bank behind the bridge footing as well.
bank_rgb=np.asarray(terrain,dtype=int)
bank_sky=(bank_rgb[:,:,2]>bank_rgb[:,:,0]+14) & (bank_rgb[:,:,2]>bank_rgb[:,:,1]-4)
alpha[(bank_weight>0) & bank_sky]=0
# Model the lip and underside across the front of the island. Follow the
# uneven rock silhouette so the lighting wraps around individual outcrops.
bottom=source.height-1-np.argmax(alpha[::-1]>128,axis=0)
height_above_base=bottom[None,:]-np.arange(source.height)[:,None]
front=np.clip((bottom-410)/220,0,1)[None,:]
shade=np.exp(-(np.maximum(height_above_base,0)/44)**2)*front
sun=np.exp(-((height_above_base-87)/25)**2)*front
rock=np.asarray(terrain,dtype=float)
rock*=1-shade[:,:,None]*np.array([.30,.24,.14])
rock+=sun[:,:,None]*np.array([10,7,2])
terrain=Image.fromarray(np.uint8(np.clip(rock,0,255)))
if args.cliff_reference:
    if cliff.size!=source.size:
        raise ValueError("Expected a 1672 x 941 cliff reference")
    # Register the meadow with the flower border, below the last row of beds.
    # The covered middle of the underside continues behind the navigation.
    rim=np.interp(x[0],[0,92,190,315,400,490,580,1050,1140,1190,1230,1350],
        [455,510,521,555,606,627,644,644,617,572,578,484])
    mix=smooth((y-rim)/13)
    foot=np.interp(x[0],[0,24,64,102,150,197,245,305,377,430,515,630,755,884,1003,1085,1175,1232,1280,1348,1350],
        [472,529,570,587,623,667,706,762,803,821,837,851,859,847,823,799,760,677,487,317,304])
    sample_y=np.minimum(y,747+np.maximum(0,y-747)*np.minimum(1,65/np.maximum(1,foot-747)))
    cliff_rgb=np.asarray(cliff)[sample_y.astype(int),x]
    r,g,b=cliff_rgb.astype(int).transpose(2,0,1)
    sky_pixel=(b>r+22)&(b>g+3)
    cliff_alpha=smooth((foot-y)/3)*(1-sky_pixel*smooth((y-foot+27)/18))
    dock_edge=np.interp(y[:,0],[540,562,586,610,645],[1260,1255,1244,1233,1225])[:,None]
    cliff_alpha*=1-smooth((x-dock_edge)/3)*smooth((y-555)/15)
    # Above the dock the reusable terrain already follows the bank outline.
    mix*=1-smooth((x-1150)/35)*(1-smooth((y-565)/26))
    terrain=Image.fromarray(np.uint8(np.asarray(terrain)*(1-mix[:,:,None])+cliff_rgb*mix[:,:,None]))
    alpha=np.uint8(alpha*(1-mix)+255*cliff_alpha*mix)
    # Restore the vertical rock face along the stairs, including its blue
    # reflected light. Only key sky near the silhouette, never inside rock.
    ledge=np.interp(y[:,0],[300,320,340,360,382,402,422,441,461,480,500,518,536,555,573,590,610,633,655,673,694,712,735],
        [1347,1341,1331,1326,1318,1303,1290,1269,1261,1244,1241,1235,1237,1262,1274,1270,1255,1248,1230,1221,1202,1190,1177])
    face_rgb=np.asarray(cliff)
    distance=ledge[:,None]-x
    edge_rgb=face_rgb.astype(int)
    pale_sky=(edge_rgb[:,:,2]>edge_rgb[:,:,0]+32)&(edge_rgb[:,:,1]>edge_rgb[:,:,0]+16)&(edge_rgb[:,:,2]>139)
    visible=smooth((distance+3)/4)*(1-pale_sky*smooth((9-distance)/8))
    # Where the original deck hides the stone, follow the exposed rock and
    # turf below the deck in shoreline-relative coordinates.
    hidden=np.asarray(mask(coords("1159,468 1184,461 1197,475 1198,486 1245,503 1286,515 1287,594 1234,579 1186,562 1160,561")).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(2)))/255
    donor_y=np.clip(600+(y-465)*.48,0,source.height-1).astype(int)
    donor_x=np.clip(x-ledge[:,None]+ledge[donor_y],0,source.width-1).astype(int)
    patch=face_rgb[donor_y,donor_x]
    restored=face_rgb*(1-hidden[:,:,None])+patch*hidden[:,:,None]
    visible=visible*(1-hidden)+smooth((distance+1)/3)*hidden
    # Follow the inside of the actual winding path down to the last step.
    # A vertical cutoff here used to remove half the stones beside the post.
    inner=np.interp(y[:,0],[215,265,300,345,395,450,485,522,585,633,665,720,815],
        [972,1085,1140,1150,1150,1110,1081,1095,1144,1080,901,824,795])[:,None]
    band=smooth((x-inner)/9)*smooth((y-283)/16)*smooth((807-y)/29)
    last_bed=mask([(px+490,py) for px,py in locked]).filter(ImageFilter.MaxFilter(11))
    band*=1-np.asarray(last_bed)/255
    # Recover the lower shelf from the original, including blue-grey facets
    # and hanging vines outside the old polygon.
    lower_edge=np.interp(y[:,0],[638,661,686,710,734,758,778,796,814],
        [1236,1222,1210,1203,1186,1151,1118,1081,1045])[:,None]
    lower_visible=smooth((lower_edge+6-x)/5)*(1-pale_sky*smooth((x-lower_edge+16)/12))
    low=smooth((y-638)/24)
    visible=visible*(1-low)+lower_visible*low
    terrain.paste(Image.fromarray(np.uint8(restored)),mask=Image.fromarray(np.uint8(255*band)))
    alpha=np.uint8(alpha*(1-band)+255*visible*band)
    # Transfer the loop of individual stepping stones and their contact
    # shadows. Keep the separately rendered props out of this terrain layer.
    steps=Image.new("L",source.size)
    path=coords("291,445 280,403 286,346 321,303 374,267 431,239 510,219 602,211 690,206 748,206 812,209 909,217 1000,232 1087,251 1164,291 1216,329 1222,360 1200,397 1163,433 1137,472 1132,506 1141,536")
    ImageDraw.Draw(steps).line(path,fill=255,width=46,joint="curve")
    ImageDraw.Draw(steps).line(coords("289,451 310,480 350,506 374,541 391,576 418,604 470,627 538,644 620,651 750,649 840,645 926,643 1025,640 1101,630"),fill=255,width=31,joint="curve")
    obstruction=np.maximum.reduce([np.asarray(mask(p)) for p in (glass,stall,leafy,sunflower)])
    obstruction=np.maximum(obstruction,np.asarray(label))
    for left,top,right,bottom in [(494,222,548,276),(615,232,716,269),(820,222,877,277),(905,235,1011,274)]:
        badge=Image.new("L",source.size)
        ImageDraw.Draw(badge).rectangle((left,top,right,bottom),fill=255)
        obstruction=np.maximum(obstruction,np.asarray(badge))
    # Bed bodies graze the lower path at the rear corners of the rim.
    for dx in (0,163,326,490):
        obstruction=np.maximum(obstruction,np.asarray(mask([(px+dx,py) for px,py in locked])))
    clear=255-np.asarray(Image.fromarray(obstruction).filter(ImageFilter.MaxFilter(13)))
    lane_alpha=np.minimum(np.asarray(steps.filter(ImageFilter.GaussianBlur(3))),clear)
    terrain.paste(cliff,mask=Image.fromarray(lane_alpha))
    # These stretches pass behind movable props in the painting. Rebuild the
    # whole lane on clean grass so a different nursery or helper cannot expose
    # rectangular overlay edges or fragments of the original character.
    arc=coords("299,476 286,451 278,423 278,391 282,357 294,325 311,304 339,284 369,265 402,247 437,232 473,222 510,216 548,211 586,207 624,204 662,202 700,201 738,202 776,204 814,207 852,211 890,216 928,222 966,229 1004,237 1041,246 1078,256 1114,270")
    lane=Image.new("L",source.size)
    brush=ImageDraw.Draw(lane)
    brush.line(arc,fill=255,width=76,joint="curve")
    brush.polygon(coords("279,347 303,302 353,292 397,323 405,362 400,430 378,459 312,467 279,439"),fill=255)
    # Expand over the rear seam at the foot of the hedge.
    brush.polygon(coords("362,197 413,185 540,178 675,169 810,168 954,179 1092,192 1114,224 1060,251 948,232 737,218 533,230 391,261"),fill=255)
    terrain.paste(lawn,mask=lane.filter(ImageFilter.GaussianBlur(9)))
    stone=cliff.crop((665,195,705,216)).convert("RGBA")
    stone.putalpha(mask(coords("668,205 673,201 686,198 696,198 702,201 702,207 698,211 687,214 675,213 669,211")).crop((665,195,705,216)))
    for i,(px,py) in enumerate(arc):
        tile=stone.transpose(Image.Transpose.FLIP_LEFT_RIGHT) if i%2 else stone
        tile=tile.rotate(5*np.sin(i*2.1),Image.Resampling.BICUBIC)
        terrain.paste(tile,(px-20,py-10),tile)
    # Anchor the actual cloud bank behind the landing. Reconstruct the sky
    # under the removable bridge from clear rows on either side of the span.
    sky_start=np.maximum(1300,ledge[:,None]+20).astype(int)
    cloud_x=np.clip(sky_start+np.abs(x-sky_start),0,source.width-1)
    cloud_rgb=face_rgb[y,cloud_x].copy()
    t=smooth((y-477)/124)[:,:,None]
    clear_x=np.maximum(x,1296)
    under_span=face_rgb[477,clear_x]*(1-t)+face_rgb[601,clear_x]*t
    cover=smooth((y-467)/14)*smooth((609-y)/15)*smooth((1456-x)/22)
    cloud_rgb=np.uint8(cloud_rgb*(1-cover[:,:,None])+under_span*cover[:,:,None])
    cloud=Image.fromarray(cloud_rgb).convert("RGBA")
    cloud_alpha=smooth((x-1120)/80)*smooth((1672-x)/72)*smooth((y-275)/74)*smooth((812-y)/58)
    cloud_alpha*=smooth((x-ledge[:,None]+5)/46)
    cloud_alpha*=1-smooth((x-1568)/20)*(1-smooth((y-343)/15))
    cloud.putalpha(Image.fromarray(np.uint8(255*cloud_alpha)))
    cloud.crop((1120,275,1672,812)).save(world/"garden-dock-cloud.webp",lossless=True)
    # Extract the stone path, rocky underside and flowering tree together.
    # The sign and wooden far post remain separate interactive scene layers.
    bank_box=(1200,263,1615,697)
    bank_shape=mask(coords("1225,554 1261,528 1290,492 1339,467 1385,444 1416,412 1431,397 1419,376 1423,346 1441,320 1465,298 1496,287 1529,286 1554,298 1577,325 1583,358 1577,394 1550,422 1530,453 1515,485 1480,527 1439,559 1404,586 1350,615 1307,642 1271,651 1240,635 1225,612"))
    bank=shore.copy()
    footing=mask(coords("1223,505 1260,502 1272,528 1262,558 1263,582 1237,586 1219,569")).filter(ImageFilter.GaussianBlur(2))
    bank.paste(shore.crop((1242,494,1311,597)),(1207,494),footing.crop((1207,494,1276,597)))
    bank=bank.crop(bank_box).convert("RGBA")
    bank.putalpha(bank_shape.filter(ImageFilter.GaussianBlur(9)).crop(bank_box))
    bank.save(world/"garden-landing-path.webp",lossless=True)
    # The first painting exposes the complete underside in front of the sky.
    # Register it below the deep cliff with a smooth vertical displacement,
    # retaining the original rock shapes, hanging leaves and cool shadows.
    lift=np.interp(x[0],[0,210,405,530,740,946,1120,1260],[0,14,34,52,60,55,30,0])
    original_y=np.clip(np.rint(y-lift),0,source.height-1).astype(int)
    rough_bottom=np.interp(x[0],[0,65,180,300,415,515,630,755,884,1003,1085,1175,1232,1300],
        [492,562,636,719,790,807,812,818,810,797,764,700,592,451])
    original_y=np.clip(np.rint(original_y+.38*np.maximum(rough_bottom-original_y,0)),0,source.height-1).astype(int)
    lower=rgb[original_y,x]
    # Key only the exterior, connected to the bottom of the local contour.
    # Dark blue rock faces and enclosed crevices belong to the island.
    src_y=np.arange(source.height)[:,None]
    exterior=(src_y>rough_bottom+17)|(src_y>=816)
    sky_near_rim=(src_y>rough_bottom-48)&(rgb[:,:,2]>163)&(rgb[:,:,2]>rgb[:,:,0]+40)&(rgb[:,:,1]>rgb[:,:,0]+20)
    outside=Image.fromarray(np.uint8(exterior|sky_near_rim)).copy()
    ImageDraw.floodfill(outside,(700,source.height-1),2)
    lower_mask=(np.asarray(outside)!=2)&~exterior
    lower_alpha=lower_mask[original_y,x]
    join=np.minimum(foot,rough_bottom+lift)-85
    underside=smooth((y-join)/28)*smooth((x-349)/32)*smooth((1190-x)/48)
    upper_a=(alpha/255)*(1-underside)
    lower_a=lower_alpha*underside
    total=upper_a+lower_a
    colour=(np.asarray(terrain)*upper_a[:,:,None]+lower*lower_a[:,:,None])/np.maximum(total[:,:,None],.0001)
    terrain=Image.fromarray(np.uint8(np.clip(colour,0,255)))
    alpha=np.uint8(255*total)
    # Keep the original tall foliage between the two independent buildings.
    hedge_weight=smooth((x-678)/13)*smooth((861-x)/12)*smooth((194-y)/24)
    hedge_weight*=1-smooth((x-750)/12)*smooth((836-x)/10)*smooth((y-146)/8)
    hedge_alpha=np.asarray(mask(island))/255*(~sky)
    hedge_weight*=hedge_alpha
    terrain.paste(cliff,mask=Image.fromarray(np.uint8(255*hedge_weight)))
    alpha=np.maximum(alpha,np.uint8(255*hedge_weight))
    # Continue the tall canopy behind both buildings, using the unobstructed
    # neighbouring crowns. Their own silhouettes form the skyline.
    for left,right,offset in [(317,682,0),(847,1126,17)]:
        u=(x-left+offset)%298
        donor_x=690+np.minimum(u,298-u)
        donor_y=np.clip(y-7,0,source.height-1)
        crown=np.asarray(cliff)[donor_y,donor_x]
        cr,cg,cb=crown.astype(int).transpose(2,0,1)
        opacity=smooth((x-left)/20)*smooth((right-x)/20)*smooth((165-y)/19)
        opacity*=smooth((cg-cb+4)/25)*smooth((y-68)/10)
        terrain.paste(Image.fromarray(crown),mask=Image.fromarray(np.uint8(255*opacity)))
        alpha=np.maximum(alpha,np.uint8(255*opacity))
export("flowering-island",terrain,(0,72,1350,891 if args.cliff_reference else 819),Image.fromarray(alpha))
# Trace the visible rock contours directly from the deep-cliff painting.
# The rock ends, the dangling vines and the detached chip have distinct masks.
for name,box,outlines in [
    ("sign-islet",(4,573,170,751),[
        "34,616 37,602 36,597 47,596 49,589 60,589 59,579 77,574 91,581 94,587 112,587 116,592 115,605 118,613 115,620 131,616 138,620 133,629 149,630 145,642 156,644 156,651 164,656 167,673 163,681 159,684 157,701 150,713 142,722 130,725 122,730 113,730 105,736 97,738 88,734 82,738 72,736 65,739 56,735 48,730 41,723 34,718 26,716 21,707 16,697 12,693 10,676 6,670 9,655 13,646 5,643 14,636 11,630 25,632 25,623 34,627",
        "14,673 23,681 24,701 22,719 19,726 16,709 17,694",
        "33,690 42,700 45,719 43,738 39,748 36,734 38,724"]),
    ("tools-islet",(103,695,281,856),[
        "109,763 119,752 128,750 123,745 132,740 144,742 143,734 148,727 157,734 157,725 161,730 161,739 175,736 181,733 180,714 177,711 181,708 188,711 190,704 195,703 196,699 202,696 205,701 215,705 216,712 224,711 226,716 223,723 218,728 217,734 232,739 240,732 243,721 248,719 247,732 254,728 258,731 254,739 261,743 258,748 271,750 269,757 277,761 273,766 280,772 276,787 270,792 267,807 258,819 249,825 242,825 236,832 229,832 222,838 212,842 207,841 198,848 190,848 183,841 176,841 167,835 160,837 151,832 148,826 139,821 133,812 127,812 121,801 119,789 111,783 108,773",
        "113,773 119,777 119,793 116,809 113,801 114,791",
        "262,781 271,780 269,801 265,810 263,804",
        "236,840 240,834 248,833 252,829 257,828 254,836 251,842 245,846 241,854 237,849"])]:
    silhouette=Image.new("L",source.size)
    for outline in outlines:
        ImageDraw.Draw(silhouette).polygon(coords(outline),fill=255)
    red,green,blue=np.asarray(cliff,dtype=int).transpose(2,0,1)
    sky_edge=(blue>red+43)&(blue>163)&(green>red+18)
    edge_band=np.asarray(silhouette.filter(ImageFilter.MinFilter(13)))==0
    silhouette=Image.fromarray(np.where(edge_band&sky_edge,0,np.asarray(silhouette)).astype("uint8"))
    export(name,cliff,box,silhouette.filter(ImageFilter.GaussianBlur(.65)))

# A dense contact core and wider penumbra, rasterized only once per shape.
for name in ("round","diamond"):
    v,u=np.indices((96,192))
    dx,dy=(u-95.5)/85,(v-47.5)/41
    distance=np.hypot(dx,dy) if name=="round" else abs(dx)+abs(dy)
    strength=.33*(1-smooth((distance-.14)/.98))+.18*(1-smooth((distance-.45)/.42))
    shadow=Image.new("RGBA",(192,96),(55,40,25,0))
    shadow.putalpha(Image.fromarray(np.uint8(255*strength)))
    shadow.save(world/f"garden-shadow-{name}.webp",lossless=True)
# UI icons sit on smooth vertical gradients. Sample each row at the outer edges.
icons={"garden_sprout":(415,827,482,885),"menu_sprout":(27,25,89,80),"coin":(1194,18,1244,59),"basket":(1413,17,1464,62),"settings":(1602,17,1647,60),"genetics":(612,824,669,886),"market":(795,822,869,887),"greenhouse":(979,824,1063,887),"islands":(1169,824,1251,888),"inspect":(1603,201,1646,247),"shovel":(1604,120,1645,165),"interface":(28,110,59,138),"center":(1601,281,1648,329)}
for name,box in icons.items():
    img=source.crop(box).convert("RGBA")
    pixels=np.array(img,dtype=float)[:,:,:3]
    background=np.median(np.concatenate([pixels[:,:2],pixels[:,-2:]],axis=1),axis=1,keepdims=True)
    distance=np.max(np.abs(pixels-background),axis=2)
    img.putalpha(Image.fromarray(np.uint8(np.clip((distance-5)/27,0,1)*255)))
    img.save(ui / ("garden-icon-"+name+".png"))
# The entire sky becomes visible during panning. Use the clean sky plate
# and place only the two distant landmarks from the reference into it.
base=Image.open(ui/"s05-sky-wide.png").convert("RGB").resize(source.size,Image.Resampling.LANCZOS)
landmarks=Image.new("L",source.size)
brush=ImageDraw.Draw(landmarks)
brush.ellipse((4,173,93,241),fill=235)
if not args.cliff_reference:
    brush.ellipse((1417,188,1535,265),fill=235)
base.paste(source,mask=landmarks.filter(ImageFilter.GaussianBlur(10)))
if args.sky_reference:
    crop=Image.open(args.sky_reference).convert("RGB")
    if crop.size!=(1082,761):
        raise ValueError("Expected the 1082 x 761 sky reference")
    # Transfer the visible sky windows at the same registration as the island.
    # Feather inside their boundaries to keep buildings and HUD out of the sky.
    pastel=np.asarray(base,dtype=float)
    highlight=np.clip((pastel[:,:,0:1]-140)/95,0,1)
    pastel=pastel*np.array([.72,.70,.65])+np.array([73,50,87])+highlight*np.array([0,24,3])
    base=Image.fromarray(np.uint8(np.clip(pastel,0,255)))
    windows=[
        [(5,133),(111,133),(168,132),(156,148),(125,152),(91,177),(63,182),(40,204),(5,220)],
        [(520,4),(711,4),(710,24),(685,61),(660,68),(630,54),(598,61),(566,58),(550,39)],
        [(873,4),(930,4),(935,67),(1079,69),(1079,127),(1039,123),(1004,108),(963,102),(910,90),(877,70)],
    ]
    matte=Image.new("L",crop.size)
    for points in windows: ImageDraw.Draw(matte).polygon(points,fill=255)
    interior=matte.filter(ImageFilter.MinFilter(29)).filter(ImageFilter.GaussianBlur(12))
    matte=Image.fromarray(np.minimum(np.asarray(matte.filter(ImageFilter.GaussianBlur(2))),np.asarray(interior)))
    bounds=(2,0,1082,753)
    region=(1350,941)
    base.paste(crop.crop(bounds).resize(region,Image.Resampling.LANCZOS),(0,0),
               matte.crop(bounds).resize(region,Image.Resampling.LANCZOS))
    if args.cliff_reference:
        # Carry the lilac cloud bank from the home view across the horizon.
        # Fill the little area behind the far post before compositing sky.
        cloud=cliff.copy()
        post_mask=Image.new("L",source.size)
        ImageDraw.Draw(post_mask).rectangle((1280,485,1457,594),fill=255)
        post_mask=post_mask.filter(ImageFilter.GaussianBlur(8))
        cloud.paste(cliff.crop((1250,581,1485,744)),(1250,457),post_mask.crop((1250,457,1485,620)))
        start=np.interp(y[:,0],[0,330,480,590,700,940],[1580,1410,1348,1320,1255,1230])[:,None]
        cloud_mix=smooth((x-start)/100)*smooth((y-345)/65)*smooth((854-y)/80)
        base.paste(cloud,mask=Image.fromarray(np.uint8(255*cloud_mix)))
    base.save(ui/"garden-sky.webp",quality=96)
