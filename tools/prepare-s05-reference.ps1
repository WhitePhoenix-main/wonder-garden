param(
  [Parameter(Mandatory)]
  [string]$References
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$art = (Resolve-Path (Join-Path $PSScriptRoot '../public/art/cozy-premium')).Path
$References = (Resolve-Path -LiteralPath $References).Path
$desktop = [Drawing.Bitmap]::new((Join-Path $References '01_DESKTOP_GARDEN.png'))
$portrait = [Drawing.Bitmap]::new((Join-Path $References '03_MOBILE_PORTRAIT.png'))
$landscape = [Drawing.Bitmap]::new((Join-Path $References '04_MOBILE_LANDSCAPE_LAYOUT.png'))
$mobileActions = [Drawing.Bitmap]::new((Join-Path $References '09_ACTIONS_MOBILE_PORTRAIT.png'))
$plant = [Drawing.Bitmap]::new((Join-Path $References '05_DESKTOP_PLANT_CARD.png'))
$actions = [Drawing.Bitmap]::new((Join-Path $References '07_ACTIONS_DETAIL.png'))
$teaser = [Drawing.Bitmap]::new((Join-Path $References '11_VALLEY_TEASER.png'))

$drawingAssemblies = @([Drawing.Bitmap].Assembly.Location, [Drawing.Rectangle].Assembly.Location)
Add-Type -ReferencedAssemblies $drawingAssemblies -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class S05ReferenceMask
{
    public static void Feather(Bitmap image, int radius, bool fadeFrame)
    {
        int width = image.Width, height = image.Height;
        var area = new Rectangle(0, 0, width, height);
        var data = image.LockBits(area, ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        try
        {
            var pixels = new byte[data.Stride * height];
            var distance = new int[width * height];
            Marshal.Copy(data.Scan0, pixels, 0, pixels.Length);
            for (int y = 0; y < height; y++)
            for (int x = 0; x < width; x++)
            {
                int i = y * width + x;
                bool atEdge = x == 0 || y == 0 || x == width - 1 || y == height - 1;
                if (pixels[y * data.Stride + x * 4 + 3] < 24 || (atEdge && fadeFrame)) continue;
                int d = radius;
                if (x > 0) d = Math.Min(d, distance[i - 1] + 1);
                if (y > 0) d = Math.Min(d, distance[i - width] + 1);
                distance[i] = d;
            }
            for (int y = height - 1; y >= 0; y--)
            for (int x = width - 1; x >= 0; x--)
            {
                int i = y * width + x;
                int d = distance[i];
                if (x < width - 1) d = Math.Min(d, distance[i + 1] + 1);
                if (y < height - 1) d = Math.Min(d, distance[i + width] + 1);
                distance[i] = d;
                double t = (double)d / radius;
                int alpha = y * data.Stride + x * 4 + 3;
                pixels[alpha] = (byte)Math.Round(pixels[alpha] * t * t * (3 - 2 * t));
            }
            Marshal.Copy(pixels, 0, data.Scan0, pixels.Length);
        }
        finally { image.UnlockBits(data); }
    }

    public static void FillSky(Bitmap image)
    {
        int width = image.Width, height = image.Height;
        var bits = image.LockBits(new Rectangle(0, 0, width, height), ImageLockMode.ReadWrite, PixelFormat.Format32bppArgb);
        try
        {
            var pixels = new byte[bits.Stride * height];
            Marshal.Copy(bits.Scan0, pixels, 0, pixels.Length);
            var weights = new float[width*height];
            var colors = new float[width*height*3];
            for (int y = 0; y < height; y++)
            for (int x = 0; x < width; x++)
            {
                int i = y*width+x, src = y*bits.Stride+x*4;
                weights[i] = pixels[src+3]/255f;
                for (int c=0; c<3; c++) colors[3*i+c] = pixels[src+c];
            }
            FillGaps(width,height,weights,colors);
            for (int y = 0; y < height; y++)
            for (int x = 0; x < width; x++)
            {
                int i=y*width+x, dst=y*bits.Stride+x*4;
                for (int c=0; c<3; c++) pixels[dst+c]=(byte)Math.Round(Math.Max(0,Math.Min(255,colors[3*i+c])));
                pixels[dst+3]=255;
            }
            Marshal.Copy(pixels, 0, bits.Scan0, pixels.Length);
        }
        finally { image.UnlockBits(bits); }
    }

    // Work from coarse to fine so empty areas inherit the surrounding sky at
    // the scale of the occlusion. Pixels with full coverage stay pinned.
    private static void FillGaps(int width,int height,float[] weight,float[] color)
    {
        if (width==1 && height==1) return;
        int nextW=(width+1)/2, nextH=(height+1)/2;
        var nextWeight=new float[nextW*nextH];
        var nextColor=new float[nextW*nextH*3];
        for (int y=0;y<height;y++)
        for (int x=0;x<width;x++)
        {
            int i=y*width+x, parent=(y/2)*nextW+x/2;
            nextWeight[parent]+=weight[i];
            for(int c=0;c<3;c++) nextColor[3*parent+c]+=color[3*i+c]*weight[i];
        }
        for (int i=0;i<nextWeight.Length;i++)
        {
            if (nextWeight[i]<=0) continue;
            for(int c=0;c<3;c++) nextColor[3*i+c]/=nextWeight[i];
            nextWeight[i]=Math.Min(1f,nextWeight[i]/4f);
        }
        FillGaps(nextW,nextH,nextWeight,nextColor);
        var restored=(float[])color.Clone();
        for(int y=0;y<height;y++)
        for(int x=0;x<width;x++)
        {
            int i=y*width+x, parent=(y/2)*nextW+x/2;
            if(weight[i]>=1) continue;
            for(int c=0;c<3;c++) restored[3*i+c]=color[3*i+c]*weight[i]+nextColor[3*parent+c]*(1-weight[i]);
        }
        for (int sweep=0;sweep<8;sweep++)
        for (int offset=0;offset<weight.Length;offset++)
        {
            int i=sweep%2==0?offset:weight.Length-1-offset;
            if(weight[i]>=1) continue;
            int left=i%width>0?i-1:i, right=i%width<width-1?i+1:i;
            int top=i>=width?i-width:i, bottom=i<weight.Length-width?i+width:i;
            for (int c=0;c<3;c++)
            {
                float average=(restored[3*left+c]+restored[3*right+c]+restored[3*top+c]+restored[3*bottom+c])/4f;
                restored[3*i+c]=color[3*i+c]*weight[i]+average*(1-weight[i]);
            }
        }
        Array.Copy(restored,color,color.Length);
    }
}
'@

function Read-Outline([string]$Outline) {
  [Drawing.PointF[]]($Outline.Trim() -split '\s+' | ForEach-Object {
    $x, $y = $_.Split(',')
    [Drawing.PointF]::new([float]$x, [float]$y)
  })
}

# Each outline is in the supplied PNG's pixel coordinates. Only the isolated
# prop inside the outline is exported. The game places it using its own anchor.
function Export-Prop($Image, [string]$File, [string]$Outline, [int]$Feather=0, [string]$Hole='', [switch]$BedGlow, [switch]$MobileBed) {
  $points = [Drawing.PointF[]](Read-Outline $Outline)
  $path = [Drawing.Drawing2D.GraphicsPath]::new()
  $path.AddPolygon($points)
  if ($Hole) { $path.AddPolygon([Drawing.PointF[]](Read-Outline $Hole)) }
  $bounds = [Drawing.Rectangle]::Ceiling($path.GetBounds())
  $bounds.Inflate(2, 2)
  $bounds.Intersect([Drawing.Rectangle]::new(0, 0, $Image.Width, $Image.Height))
  $piece = $Image.Clone($bounds, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $output = [Drawing.Bitmap]::new($bounds.Width, $bounds.Height, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [Drawing.Graphics]::FromImage($output)
  $texture = [Drawing.TextureBrush]::new($piece)
  $matrix = [Drawing.Drawing2D.Matrix]::new()
  try {
    $matrix.Translate(-$bounds.X, -$bounds.Y)
    $path.Transform($matrix)
    $graphics.SmoothingMode = [Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $graphics.FillPath($texture, $path)
    if ($Feather -gt 0) { [S05ReferenceMask]::Feather($output, $Feather, $true) }
    if ($BedGlow -or $MobileBed) {
      # Prefilter the painted bed before the canvas reduces it to phone size.
      Save-BedSprite $output $File
    } else {
      $output.Save((Join-Path $art $File), [Drawing.Imaging.ImageFormat]::Png)
    }
    if ($BedGlow) { Export-BedGlow ($File.Replace('.png','-glow.png')) $path $bounds.Width $bounds.Height }
    [pscustomobject]@{ File=$File; X=$bounds.X; Y=$bounds.Y; Width=$bounds.Width; Height=$bounds.Height }
  } finally {
    $matrix.Dispose()
    $texture.Dispose()
    $graphics.Dispose()
    $output.Dispose()
    $piece.Dispose()
    $path.Dispose()
  }
}

function Save-BedSprite($Image,$File) {
  $filtered=[Drawing.Bitmap]::new(
    [int]($Image.Width*.62),[int]($Image.Height*.62),[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g=[Drawing.Graphics]::FromImage($filtered)
  try {
    $g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::Half
    $g.DrawImage($Image,0,0,$filtered.Width,$filtered.Height)
    $filtered.Save((Join-Path $art $File),[Drawing.Imaging.ImageFormat]::Png)
  } finally { $g.Dispose(); $filtered.Dispose() }
}

function Export-BedShadow {
  $shadow=[Drawing.Bitmap]::new(248,136,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $halfWidth=74.0
  $halfHeight=40.0
  $gradient=[Math]::Sqrt(1/($halfWidth*$halfWidth)+1/($halfHeight*$halfHeight))
  try {
    for($y=0;$y -lt $shadow.Height;$y++) {
      for($x=0;$x -lt $shadow.Width;$x++) {
        $distance=([Math]::Abs($x+.5-$shadow.Width/2)/$halfWidth +
          [Math]::Abs($y+.5-$shadow.Height/2)/$halfHeight-1)/$gradient
        $contact=[Math]::Clamp(1-$distance/7,0.0,1.0)
        $ambient=[Math]::Clamp(1-$distance/22,0.0,1.0)
        $alpha=[int](255*(.18*$contact*$contact+.31*[Math]::Pow($ambient,1.35)))
        if($alpha -gt 0) { $shadow.SetPixel($x,$y,[Drawing.Color]::FromArgb($alpha,33,49,10)) }
      }
    }
    $shadow.Save((Join-Path $art 'world/s05-bed-shadow.png'),[Drawing.Imaging.ImageFormat]::Png)
  } finally { $shadow.Dispose() }
}

function Export-BedGlow($File,$Path,$Width,$Height) {
  $margin=9
  $output=[Drawing.Bitmap]::new($Width+2*$margin,$Height+2*$margin,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g=[Drawing.Graphics]::FromImage($output)
  try {
    $g.TranslateTransform($margin,$margin)
    $g.SmoothingMode=[Drawing.Drawing2D.SmoothingMode]::AntiAlias
    foreach($stroke in @(@(20,25,158,12),@(14,35,162,20),@(9,62,171,24),@(5,160,197,58),@(2.4,255,244,154))) {
      $pen=[Drawing.Pen]::new([Drawing.Color]::FromArgb($stroke[1],255,$stroke[2],$stroke[3]),[single]$stroke[0])
      $pen.LineJoin=[Drawing.Drawing2D.LineJoin]::Round
      try { $g.DrawPath($pen,$Path) }
      finally { $pen.Dispose() }
    }
    $output.Save((Join-Path $art $File),[Drawing.Imaging.ImageFormat]::Png)
  } finally { $g.Dispose(); $output.Dispose() }
}

function Export-Beds($Field, $SoilDetail) {
  $profile = @'
443,611 446,605 461,597 502,571 518,563 529,562 543,564 557,572 609,603
616,608 620,615 620,639 614,644 581,665 550,682 538,686 525,686 513,683
483,666 449,645 444,640 443,630
'@
  $locked = $Field.Clone()
  $wooden = $Field.Clone()
  $iron = $null
  $soil = [Drawing.Drawing2D.GraphicsPath]::new()
  $soil.AddPolygon([Drawing.PointF[]](Read-Outline '530,579 540,580 602,617 534,655 462,617'))
  try {
    $g=[Drawing.Graphics]::FromImage($locked)
    $stonePatch=$Field.Clone([Drawing.Rectangle]::new(556,607,19,23),[Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $stones=[Drawing.TextureBrush]::new($stonePatch,[Drawing.Drawing2D.WrapMode]::TileFlipXY)
    $g.FillRectangle($stones,506,588,50,57)
    $stones.Dispose()
    $stonePatch.Dispose()
    $g.Dispose()
    Export-Prop $locked 'world/s05-ref-bed-locked.png' $profile
    Export-Prop $Field 'world/s05-ref-bed-lock.png' @'
510,606 511,600 515,596 521,592 529,590 538,592 545,598 549,605 549,612
553,615 553,632 551,638 547,642 515,642 510,639 508,635 508,614 510,611
'@ -Hole '518,611 519,604 523,600 530,598 537,602 541,607 541,611'

    $g=[Drawing.Graphics]::FromImage($wooden)
    $soilPatch=$SoilDetail.Clone([Drawing.Rectangle]::new(191,272,74,53),[Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $ground=[Drawing.TextureBrush]::new($soilPatch,[Drawing.Drawing2D.WrapMode]::TileFlipXY)
    $ground.ScaleTransform(.82,.82)
    $g.FillPath($ground,$soil)
    $ground.Dispose()
    $soilPatch.Dispose()
    $g.Dispose()
    Export-Prop $wooden 'world/s05-ref-bed-wood.png' $profile

    $iron=$wooden.Clone()
    $g=[Drawing.Graphics]::FromImage($iron)
    foreach ($corner in @(
      @{Out=@(443,598,29,48); In=@(622,598,28,37); Mask='443,611 446,605 460,598 470,605 470,612 461,621 461,647 447,641 443,637'},
      @{Out=@(593,598,28,47); In=@(730,598,26,36); Mask='597,600 617,609 620,615 620,638 605,646 602,621 593,614'}
    )) {
      $clip=[Drawing.Drawing2D.GraphicsPath]::new()
      $clip.AddPolygon([Drawing.PointF[]](Read-Outline $corner.Mask))
      $g.SetClip($clip)
      $ox,$oy,$ow,$oh=$corner.Out
      $ix,$iy,$iw,$ih=$corner.In
      $g.DrawImage($SoilDetail,[Drawing.Rectangle]::new($ox,$oy,$ow,$oh),$ix,$iy,$iw,$ih,[Drawing.GraphicsUnit]::Pixel)
      $clip.Dispose()
    }
    $g.Dispose()
    Export-Prop $iron 'world/s05-ref-bed-iron.png' $profile
  } finally {
    $soil.Dispose()
    $locked.Dispose()
    $wooden.Dispose()
    if ($iron) { $iron.Dispose() }
  }
}

function Export-Plants($Field, $Detail) {
  Export-Prop $Detail 'world/s05-ref-sprout.png' @'
181,713 183,706 190,701 202,700 214,702 226,706 235,714 240,725 244,731
247,721 254,715 262,710 268,707 269,710 269,716 264,723 257,729 247,735
244,741 243,749 242,754 236,754 235,749 236,741 233,734 222,733 211,732
202,729 192,724 186,719
'@
  Export-Prop $Detail 'world/s05-ref-strawberry-leaves.png' @'
987,250 994,238 1007,229 1022,228 1035,234 1028,228 1027,216 1038,213 1052,213
1064,217 1076,213 1090,213 1098,209 1115,213 1127,222 1137,218 1150,219
1162,224 1167,230 1163,238 1155,244 1170,240 1184,243 1194,248 1201,257
1204,263 1198,270 1185,272 1170,267 1160,268 1162,277 1173,286 1175,293
1171,305 1166,308 1160,303 1155,307 1148,303 1149,317 1145,326 1134,328
1127,323 1120,327 1113,326 1108,320 1101,326 1095,324 1087,314 1084,307
1078,315 1071,322 1061,327 1054,325 1049,320 1049,306 1045,296 1038,298
1034,293 1029,297 1024,292 1017,298 1010,296 1008,290 1004,291 1001,283
1006,275 1013,269 1010,262 998,263 993,258 987,255
'@
  Export-Prop $Field 'world/s05-ref-strawberry-ripe.png' @'
463,245 470,238 478,240 480,233 488,232 487,225 493,222 498,224 503,221
508,226 511,229 514,235 519,238 528,241 539,245 550,246 562,243 570,238
576,232 579,224 586,224 594,221 597,226 602,224 606,231 601,235 610,238
615,244 612,252 605,253 602,262 596,272 589,278 582,277 579,283 573,285
569,289 561,290 553,286 545,295 540,299 533,296 527,288 518,290 511,297
502,295 500,287 491,283 488,276 481,269 475,264 470,264 468,257 462,254
'@
  Export-Prop $Field 'world/s05-ref-radish-ripe.png' @'
1023,249 1028,241 1035,238 1045,241 1052,246 1056,252 1062,250 1069,253
1071,245 1077,241 1085,242 1093,249 1097,255 1103,250 1110,249 1117,251
1120,246 1129,243 1138,244 1144,249 1144,255 1141,262 1136,269 1131,277
1123,281 1121,287 1118,293 1112,295 1105,294 1099,290 1097,284 1102,279
1103,270 1097,270 1093,275 1087,282 1086,288 1088,292 1086,299 1080,302
1073,301 1067,297 1066,293 1068,286 1069,278 1063,274 1057,278 1061,284
1060,291 1053,295 1047,293 1043,289 1043,284 1047,279 1046,274 1038,272
1034,268 1029,263 1026,256
'@
  Export-Prop $Field 'world/s05-ref-radish-leaves.png' @'
1023,249 1028,241 1035,238 1045,241 1052,246 1056,252 1062,250 1069,253
1071,245 1077,241 1085,242 1093,249 1097,255 1103,250 1110,249 1117,251
1120,246 1129,243 1138,244 1144,249 1144,255 1141,262 1136,269 1131,277
1123,281 1114,281 1108,279 1103,270 1097,270 1093,275 1086,283 1081,286
1076,285 1069,278 1063,274 1057,278 1051,280 1047,277 1046,274 1038,272
1034,268 1029,263 1026,256
'@
  Export-Prop $Field 'world/s05-ref-clover-leaves.png' @'
468,381 471,373 478,372 476,367 484,362 491,364 502,361 511,362 520,367
528,364 537,366 544,364 551,365 560,362 569,362 574,359 582,362 588,367
593,372 592,377 588,380 592,387 585,391 582,398 575,398 568,394 565,402
560,403 555,400 549,407 542,409 536,407 531,403 526,407 519,407 513,405
508,400 508,393 501,395 497,396 490,393 487,389 479,391 473,388
'@
  Export-Prop $Field 'world/s05-ref-sunflower-ripe.png' @'
860,231 865,223 870,224 869,219 877,216 879,219 880,213 888,211
895,216 899,217 902,224 903,234 906,242 913,247 921,249 927,247 931,251
930,257 922,262 915,259 910,265 902,265 904,269 914,267 921,267 930,270
934,278 937,282 931,282 923,283 916,280 909,278 903,275 903,285 901,287
896,286 895,276 889,278 879,281 872,279 864,280 864,275 869,270 881,267
888,269 894,270 894,265 888,265 882,260 878,258 871,259 868,254 870,248
863,247 860,241 863,237
'@
  # The ready marker covers the right half of the flower in 01.
  # Complete the missing petals with the pixels of the visible side.
  $sunflowerFile=Join-Path $art 'world/s05-ref-sunflower-ripe.png'
  $sunflower=[Drawing.Bitmap]::new($sunflowerFile)
  $petals=$sunflower.Clone([Drawing.Rectangle]::new(0,0,37,56),[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $petals.RotateFlip([Drawing.RotateFlipType]::RotateNoneFlipX)
  $completed=[Drawing.Bitmap]::new($sunflower.Width,$sunflower.Height,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g=[Drawing.Graphics]::FromImage($completed)
  $g.DrawImageUnscaled($petals,37,0)
  $g.DrawImageUnscaled($sunflower,0,0)
  $g.Dispose()
  $petals.Dispose()
  $sunflower.Dispose()
  $completed.Save($sunflowerFile,[Drawing.Imaging.ImageFormat]::Png)
  $completed.Dispose()
  Export-Prop $Field 'world/s05-ref-withered.png' @'
670,361 676,352 684,346 696,345 704,340 714,338 725,338 734,340 743,346
752,346 761,351 771,359 780,365 783,372 776,369 770,366 766,362 758,360
752,358 749,361 755,366 762,372 766,382 763,387 762,394 757,393 750,386
745,377 741,368 734,364 728,370 727,381 729,385 737,383 742,385 749,391
751,397 744,399 741,396 737,393 732,394 730,399 734,405 726,407 719,404
719,398 716,393 711,395 707,402 703,401 702,397 707,390 711,386 717,388
718,385 717,377 713,368 709,365 707,368 704,377 700,387 695,392 692,391
694,383 691,380 686,381 686,376 690,369 697,364 705,361 703,355 697,350
692,353 689,360 683,371 679,374 676,371 679,359 675,366 672,368
'@
}

function Export-WideSky($Image) {
  $mask = [Drawing.Bitmap]::new($Image.Width, $Image.Height, [Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $graphics = [Drawing.Graphics]::FromImage($mask)
  $texture = [Drawing.TextureBrush]::new($Image)
  try {
    # Only unobstructed sky. Leave the areas behind world props and HUD to the underlay.
    $regions = @(
      '0,106 374,106 344,122 294,130 275,149 187,156 146,182 93,224 63,285 26,339 20,466 35,551 59,633 104,701 159,750 209,796 248,824 248,942 0,942',
      '391,0 550,0 532,27 499,47 482,63 451,71 390,71',
      '1288,89 1673,89 1673,228 1507,228 1486,195 1451,164 1374,132 1320,115',
      '1673,424 1673,942 1421,942 1421,820 1355,809 1411,771 1454,730 1484,683 1510,620 1510,545 1496,504 1506,468'
    )
    foreach ($region in $regions) {
      $graphics.FillPolygon($texture, [Drawing.PointF[]](Read-Outline $region))
    }
    [S05ReferenceMask]::Feather($mask, 26, $false)
    $mask.Save((Join-Path $art 'ui/s05-ref-sky.png'), [Drawing.Imaging.ImageFormat]::Png)
  } finally {
    $texture.Dispose()
    $graphics.Dispose()
    $mask.Dispose()
  }
}

function Export-MobileSky($Image,[string]$Name,[string[]]$Occlusions) {
  $sky=$Image.Clone([Drawing.Rectangle]::new(0,0,$Image.Width,$Image.Height),[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g=[Drawing.Graphics]::FromImage($sky)
  try {
    $g.CompositingMode=[Drawing.Drawing2D.CompositingMode]::SourceCopy
    foreach($shape in $Occlusions) { $g.FillPolygon([Drawing.Brushes]::Transparent,(Read-Outline $shape)) }
    $g.Dispose()
    [S05ReferenceMask]::Feather($sky,13,$false)
    [S05ReferenceMask]::FillSky($sky)
    $sky.Save((Join-Path $art "ui/s05-mobile-sky-$Name.png"),[Drawing.Imaging.ImageFormat]::Png)
  } finally { $g.Dispose(); $sky.Dispose() }
}

function Export-MobileSkies($Tall,$Wide) {
  # Hide the game objects and UI before constructing the background plate.
  Export-MobileSky $Tall 'portrait' @(
    '14,19 454,19 466,106 12,114',
    '730,16 838,16 838,114 730,115',
    '0,151 50,148 93,130 154,116 244,131 281,110 339,118 381,165 444,155 518,137 561,127 706,124 757,122 827,171 853,169 853,1410 804,1429 740,1443 651,1464 600,1478 469,1494 223,1493 102,1471 0,1441',
    '20,1471 831,1471 840,1646 12,1647',
    '12,1649 842,1649 843,1816 11,1816'
  )
  Export-MobileSky $Wide 'landscape' @(
    '14,11 464,11 473,109 10,112',
    '1727,13 1826,14 1834,106 1727,110',
    '186,334 208,270 250,230 287,171 339,137 403,109 495,88 552,70 585,48 623,4 640,0 1170,0 1184,32 1231,68 1304,81 1365,104 1442,154 1491,241 1510,325 1503,388 1496,440 1487,486 1472,572 1420,638 1328,682 1231,710 1136,721 1020,725 568,716 436,697 353,658 276,611 227,556 196,483 181,416',
    '1458,416 1493,392 1531,379 1575,355 1651,352 1695,392 1699,439 1664,492 1628,534 1582,561 1538,543 1510,522 1476,506 1439,496',
    '1704,418 1838,418 1838,556 1709,561',
    '1710,551 1834,552 1833,664 1710,664',
    '335,690 1500,690 1507,846 333,846'
  )
}

function Export-MobileControls($Tall) {
  Export-Prop $Tall 'ui/s05-mobile-icon-menu_sprout.png' @'
70,1694 73,1691 84,1691 94,1693 105,1698 110,1706 116,1693 124,1685
136,1679 143,1677 146,1679 144,1694 140,1704 133,1713 126,1718 115,1722
113,1733 114,1745 110,1749 106,1746 106,1733 105,1723 94,1720 83,1715
75,1707 72,1700
'@
  Export-Prop $Tall 'ui/s05-mobile-icon-genetics.png' @'
243,1679 248,1677 254,1678 260,1683 260,1687 274,1689 288,1690 291,1682
297,1678 303,1679 308,1684 309,1692 305,1704 301,1712 293,1720 298,1729
299,1740 296,1746 289,1749 282,1747 277,1742 276,1737 264,1736 253,1735
251,1743 247,1747 241,1748 235,1745 233,1740 234,1730 239,1719 247,1711
244,1705 241,1699 241,1692
'@
  Export-Prop $Tall 'ui/s05-mobile-icon-market.png' @'
391,1682 394,1678 452,1678 459,1681 459,1686 466,1694 470,1702 468,1708
463,1710 463,1726 462,1731 462,1742 459,1747 389,1747 386,1744 386,1734
386,1710 381,1708 380,1703 383,1696 388,1689 391,1685
'@
  Export-Prop $Tall 'ui/s05-mobile-icon-greenhouse.png' @'
535,1735 538,1732 539,1709 544,1695 552,1687 562,1680 573,1677 593,1678
606,1681 614,1688 620,1697 623,1707 624,1731 627,1734 627,1742 619,1746
540,1747 535,1743
'@
  Export-Prop $Tall 'ui/s05-mobile-icon-islands.png' @'
705,1740 709,1722 714,1699 721,1695 734,1692 736,1686 743,1679 753,1675
764,1677 773,1682 778,1692 786,1695 793,1718 797,1739 795,1744 776,1743
755,1749 748,1749 729,1744 712,1746 705,1745
'@
  Export-Prop $Tall 'ui/s05-mobile-icon-coin.png' @'
42,75 45,67 52,61 60,58 63,52 69,46 78,41 88,40 97,42 104,47 107,54
107,62 103,71 96,77 88,80 76,80 69,86 56,88 48,85 43,82
'@
  Export-Prop $Tall 'ui/s05-mobile-icon-basket.png' @'
258,64 260,54 267,52 270,42 275,34 282,29 290,27 299,30 306,36 310,44
311,51 317,54 320,62 317,69 315,83 309,90 300,93 276,93 267,89 263,82
261,72
'@ -Hole '277,48 279,42 285,37 294,37 301,41 304,48 304,53 277,53'
  Export-Prop $Tall 'ui/s05-mobile-icon-settings.png' @'
777,39 791,39 793,45 798,48 804,46 810,52 807,59 810,63 816,65 815,74
809,76 806,81 808,86 801,91 795,88 791,90 789,97 779,97 777,91 770,87
763,90 758,85 760,78 756,74 750,72 751,63 757,61 761,56 758,51 765,46
771,48 777,44
'@ -Hole '776,65 778,61 784,59 790,60 795,64 796,69 793,74 789,77 782,76 777,72'
  $crop=$Tall.Clone([Drawing.Rectangle]::new(745,1330,65,62),[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  try {
    for($y=0;$y -lt $crop.Height;$y++) {
      for($x=0;$x -lt $crop.Width;$x++) {
        $p=$crop.GetPixel($x,$y)
        $opacity=[int][Math]::Clamp((231.0-$p.R)*2.22,0,255)
        $crop.SetPixel($x,$y,[Drawing.Color]::FromArgb($opacity,117,57,17))
      }
    }
    $crop.Save((Join-Path $art 'ui/s05-mobile-icon-center.png'),[Drawing.Imaging.ImageFormat]::Png)
  } finally { $crop.Dispose() }
}

function Draw-MaskedCrop($Graphics,$Image,[int[]]$Source,[int[]]$Destination,[string]$Outline) {
  $path=[Drawing.Drawing2D.GraphicsPath]::new()
  $path.AddPolygon([Drawing.PointF[]](Read-Outline $Outline))
  $saved=$Graphics.Save()
  try {
    $Graphics.SetClip($path)
    $Graphics.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $rect=[Drawing.Rectangle]::new($Destination[0],$Destination[1],$Destination[2],$Destination[3])
    $Graphics.DrawImage($Image,$rect,$Source[0],$Source[1],$Source[2],$Source[3],[Drawing.GraphicsUnit]::Pixel)
  } finally {
    $Graphics.Restore($saved)
    $path.Dispose()
  }
}

function Export-PortraitCliff($Field) {
  $ground=$Field.Clone()
  $g=[Drawing.Graphics]::FromImage($ground)
  try {
    # The center button covers the right rock face. Fill its footprint with an
    # adjacent rock face before exporting the non-interactive foreground.
    Draw-MaskedCrop $g $Field @(613,1345,101,96) @(716,1310,119,108) '720,1314 831,1311 834,1398 824,1416 740,1419 719,1400'
    $g.Dispose()
    Export-Prop $ground 'world/s05-mobile-front-cliff.png' @'
0,1255 29,1244 75,1247 127,1250 164,1264 223,1260 260,1265 302,1274 356,1273
404,1266 460,1268 518,1269 574,1269 633,1264 683,1262 725,1254 773,1249
823,1238 853,1230 853,1382 824,1396 790,1405 754,1410 725,1423 699,1432
674,1430 647,1449 618,1458 574,1465 532,1457 512,1445 474,1452 447,1467
411,1473 377,1465 350,1454 333,1463 299,1475 269,1470 242,1459 213,1469
177,1473 150,1463 133,1451 102,1456 71,1455 50,1448 38,1433 24,1410 0,1411
'@ 9
    Tidy-MobileSilhouette 's05-mobile-front-cliff' { param($ink,$x,$y) $ink.G -le $ink.R+35 -or $ink.B -lt $ink.G+18 }
  } finally { $g.Dispose(); $ground.Dispose() }
}

function Export-MobilePaths($Tall,$Wide) {
  Export-Prop $Tall 'world/s05-portrait-path-back.png' @'
86,440 94,427 109,419 127,417 134,410 153,402 172,400 188,393 210,389 237,389
252,383 281,382 313,381 331,376 363,377 380,373 411,375 438,375 459,379 488,378
519,381 540,381 569,384 594,385 621,387 649,391 672,394 696,397 719,403 739,409
761,410 784,419 804,429 822,437 840,446 853,455 853,481 839,476 824,466 806,462
789,455 769,449 749,446 725,440 705,434 680,431 656,426 634,423 607,420 582,417
557,417 536,413 513,413 489,411 466,413 438,411 415,411 389,410 364,413 342,414
315,417 291,418 267,422 243,423 219,429 195,431 173,435 148,435 125,442 105,453 91,453
'@ 5
  Export-Prop $Tall 'world/s05-portrait-path-front.png' @'
0,1139 14,1150 23,1165 44,1174 65,1176 83,1181 96,1193 123,1197 155,1200 170,1208
196,1214 223,1214 247,1210 271,1209 298,1211 320,1214 340,1208 371,1205 400,1209
419,1211 448,1209 474,1211 497,1217 520,1215 545,1218 574,1213 597,1210 624,1211
644,1210 671,1204 697,1206 721,1196 748,1193 768,1186 795,1182 813,1169 826,1154
843,1145 853,1144 853,1182 838,1188 825,1201 801,1209 779,1219 753,1225 731,1235
706,1240 683,1248 658,1252 634,1253 609,1260 584,1264 560,1266 534,1264 508,1267
480,1263 454,1267 428,1262 400,1262 375,1261 349,1264 322,1262 297,1264 273,1261
245,1262 219,1261 192,1257 166,1257 141,1250 118,1246 94,1236 70,1230 48,1226
27,1212 13,1198 0,1186
'@ 5
  Export-Prop $Wide 'world/s05-landscape-path-front.png' @'
337,383 369,383 372,403 379,419 405,424 415,443 438,452 456,468 471,477 485,492
512,542 533,552 553,559 583,571 610,581 638,588 666,590 694,590 726,590 759,589
802,587 846,587 897,587 942,587 986,585 1031,585 1074,585 1116,581 1154,576 1188,564
1212,555 1236,542 1252,527 1264,512 1265,497 1249,484 1247,461 1246,444 1239,424
1241,404 1234,391 1243,379 1272,381 1277,398 1273,417 1278,432 1288,446 1288,462
1296,479 1311,486 1314,503 1307,523 1294,539 1283,551 1268,565 1245,580 1220,595
1193,604 1162,613 1132,620 1095,623 1056,622 1013,627 967,627 927,627 882,627
835,628 786,625 743,626 710,619 678,616 645,610 613,598 587,591 554,580 527,572
504,560 480,552 454,542 427,528 408,510 386,492 367,474 350,453 342,432 333,414
'@ 6
  $back=$Wide.Clone()
  $g=[Drawing.Graphics]::FromImage($back)
  try {
    # Harvest and clock badges cover several stones in the reference.
    foreach($part in @(
      @{At=@(589,144,88,36); Outline='588,147 613,143 664,143 678,151 677,179 593,180'},
      @{At=@(671,145,61,35); Outline='670,146 718,144 733,147 731,180 669,180'},
      @{At=@(751,147,104,34); Outline='749,157 770,145 836,145 857,157 855,181 750,180'},
      @{At=@(953,145,67,35); Outline='952,153 961,142 1007,142 1019,153 1018,179 956,178'},
      @{At=@(1088,147,101,36); Outline='1087,153 1104,145 1169,144 1188,153 1190,181 1087,180'}
    )) { Draw-MaskedCrop $g $Wide @(857,146,73,30) $part.At $part.Outline }
    $g.Dispose()
    Export-Prop $back 'world/s05-landscape-path-back.png' @'
368,220 390,204 413,193 440,178 468,165 499,155 531,151 561,148 591,148 620,146
652,145 687,147 717,146 748,147 778,146 810,146 845,147 875,147 905,147 940,147
971,147 1004,148 1036,146 1068,146 1102,147 1136,145 1169,146 1200,146 1231,152
1264,158 1290,167 1315,179 1341,193 1362,208 1377,223 1384,237 1360,248 1342,236
1320,223 1297,211 1273,200 1246,192 1216,183 1186,179 1154,178 1120,178 1088,179
1054,178 1021,179 989,179 959,178 925,178 894,177 862,178 832,178 799,179 768,177
737,177 706,177 672,178 640,177 608,178 577,177 544,178 511,183 484,189 457,201
432,213 407,226 387,240 369,240 359,234
'@ 5
  } finally { $g.Dispose(); $back.Dispose() }
}

function Export-MobileBedMaterials($Field,$Wide) {
  Export-Prop $Field 'ui/s05-mobile-empty-bed.png' @'
59,1542 67,1535 122,1498 129,1497 136,1499 194,1536 199,1541 200,1569
196,1575 135,1617 128,1620 121,1616 65,1576 60,1571
'@
  $woodOutline='34,905 42,895 118,843 128,839 138,841 217,896 225,904 225,935 217,945 139,999 128,1004 117,998 43,947 35,939'
  $wood=$Field.Clone()
  $iron=$Field.Clone()
  $stone=$Field.Clone()
  $locked=$Field.Clone()
  $atlas=[Drawing.Bitmap]::new((Join-Path $art 'world/wg-atlas-04.png'))
  try {
    $g=[Drawing.Graphics]::FromImage($wood)
    Draw-MaskedCrop $g $Field @(59,1497,141,124) @(34,839,192,166) '97,950 106,945 144,945 159,950 160,983 151,994 135,1003 123,1004 103,990 96,976'
    $g.Dispose()
    Export-Prop $wood 'world/s05-mobile-bed-wood.png' $woodOutline -BedGlow

    $g=[Drawing.Graphics]::FromImage($iron)
    Draw-MaskedCrop $g $wood @(34,839,192,166) @(242,669,181,164) '258,724 319,675 333,669 346,675 408,725 399,744 353,779 363,809 349,826 332,833 312,824 301,809 304,779 267,746'
    $g.Dispose()
    Export-Prop $iron 'world/s05-mobile-bed-iron.png' '243,735 252,726 321,675 331,670 341,674 412,725 420,735 420,763 413,773 346,824 333,833 321,826 251,774 243,765' -BedGlow

    $g=[Drawing.Graphics]::FromImage($stone)
    # Rebuild the soil and rear stones behind the clover and timer.
    Draw-MaskedCrop $g $atlas @(11,52,238,185) @(634,842,190,166) @'
670,878 720,840 738,842 788,878 800,892 801,903 798,910 789,919
777,929 764,938 748,948 733,954 717,951 702,945 689,937 674,929
661,919 653,911 655,899 661,888
'@
    # Align the donor soil opening to the original bevels.
    Draw-MaskedCrop $g $atlas @(11,52,238,185) @(604,830,248,200) @'
728,872 760,887 785,896 798,902 798,910 789,919 777,929 764,938
748,948 733,954 717,951 702,945 689,937 674,929 661,919 653,911 655,902 677,887
'@
    Draw-MaskedCrop $g $atlas @(11,52,238,185) @(634,842,190,166) '696,951 705,946 745,946 755,952 757,978 750,987 743,991 705,991 696,985 692,978 692,959'
    Draw-MaskedCrop $g $atlas @(87,115,83,27) @(695,937,63,22) '700,945 707,947 719,950 734,950 747,946 754,948 749,954 740,956 709,956 700,952'
    # Carry the front blocks and moss seams through the area below the level plate.
    Draw-MaskedCrop $g $Field @(667,941,35,48) @(694,960,35,48) '694,969 704,959 727,959 730,972 730,992 718,991 708,991 700,987 694,981'
    Draw-MaskedCrop $g $Field @(757,941,28,48) @(730,960,28,48) '730,959 751,959 758,970 755,986 748,991 730,992'
    $g.Dispose()
    Export-Prop $stone 'world/s05-mobile-bed-stone.png' -BedGlow @'
634,905 644,896 715,847 726,842 738,845 813,897 823,904 823,937 815,946
746,998 730,1006 717,1001 642,949 634,939
'@
    Export-PortraitRearStoneBed $Field $stone

    $g=[Drawing.Graphics]::FromImage($locked)
    $sample=$Field.Clone([Drawing.Rectangle]::new(73,1067,22,25),[Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $pattern=[Drawing.TextureBrush]::new($sample,[Drawing.Drawing2D.WrapMode]::TileFlipXY)
    $mask=[Drawing.Drawing2D.GraphicsPath]::new()
    $mask.AddPolygon([Drawing.PointF[]](Read-Outline '97,1062 100,1046 119,1035 140,1034 151,1048 154,1062 161,1076 159,1108 150,1116 101,1116 91,1100 91,1075'))
    $g.FillPath($pattern,$mask)
    $mask.Dispose()
    $pattern.Dispose()
    $sample.Dispose()
    $g.Dispose()
    Export-Prop $locked 'world/s05-mobile-bed-locked.png' -MobileBed @'
28,1074 39,1063 116,1009 126,1005 137,1008 217,1064 225,1072 225,1104
218,1116 142,1168 129,1174 118,1170 38,1115 29,1108
'@
    Export-Prop $Field 'world/s05-mobile-lock.png' @'
98,1067 102,1065 102,1055 106,1046 113,1040 125,1037 136,1039 144,1045
149,1053 150,1065 153,1067 157,1073 157,1097 154,1106 149,1110 105,1111
98,1108 94,1101 94,1077
'@ -Hole '110,1065 111,1056 116,1050 125,1047 134,1050 139,1057 140,1065'

    Export-Prop $Field 'world/s05-mobile-bed-grade.png' @'
109,955 115,952 145,952 150,956 155,962 155,982 151,988 145,991 112,991
106,987 103,981 103,962
'@
    Export-Prop $Field 'world/s05-mobile-bed-grade-2.png' '313,781 321,777 350,777 357,781 361,787 361,809 354,817 315,817 307,811 306,790'
    Export-Prop $Field 'world/s05-mobile-bed-grade-3.png' '703,951 712,948 742,949 750,953 755,959 755,978 751,985 743,989 705,989 697,984 694,978 694,959'
    Export-LandscapeBeds $Wide $atlas
  } finally {
    $wood.Dispose()
    $atlas.Dispose()
    $locked.Dispose()
    $stone.Dispose()
    $iron.Dispose()
  }
}

function Export-PortraitRearStoneBed($Field,$Donor) {
  $rear=$Field.Clone()
  try {
    $g=[Drawing.Graphics]::FromImage($rear)
    try {
      # Repair the area covered by the flower, including the rear corner under its harvest badge.
      Draw-MaskedCrop $g $Donor @(634,842,190,166) @(434,493,182,161) @'
466,533 512,496 524,490 538,495 557,508 553,519 549,533 548,545
561,551 568,561 570,575 567,580 558,577 546,572 538,572 530,577 530,591
517,591 516,575 508,568 495,573 474,577 473,567 478,555 470,549
476,542 467,542
'@
      Draw-MaskedCrop $g $Donor @(634,842,190,166) @(434,493,182,161) '497,610 502,605 507,601 519,600 545,600 553,603 557,610 558,627 553,635 546,639 507,640 500,634 497,626'
    } finally { $g.Dispose() }
    Export-Prop $rear 'world/s05-mobile-bed-stone-rear.png' -BedGlow @'
434,555 442,547 507,501 524,493 535,496 607,549 615,556 615,591 608,600
546,643 532,652 519,653 507,647 442,605 434,594
'@
  } finally { $rear.Dispose() }
}

function Export-LandscapeBeds($Field,$Atlas) {
  $wood=$Field.Clone()
  $iron=$Field.Clone()
  $stone=$Field.Clone()
  $locked=$Field.Clone()
  try {
    $g=[Drawing.Graphics]::FromImage($wood)
    Draw-MaskedCrop $g $Field @(548,476,158,103) @(550,374,154,103) '606,444 626,439 648,445 651,460 644,470 630,476 613,471 606,463'
    $g.Dispose()
    Export-Prop $wood 'world/s05-landscape-bed-wood.png' '550,416 557,411 620,376 628,374 637,377 698,411 704,417 704,441 696,446 640,473 628,477 617,473 557,445 550,439' -BedGlow

    $g=[Drawing.Graphics]::FromImage($iron)
    Draw-MaskedCrop $g $wood @(550,374,154,104) @(727,273,148,104) '729,318 792,279 801,273 813,278 871,314 862,325 823,349 824,365 812,373 800,376 784,371 779,363 779,349 738,326'
    $g.Dispose()
    Export-Prop $iron 'world/s05-landscape-bed-iron.png' '727,317 734,311 791,278 801,275 811,277 867,311 875,317 875,337 867,345 815,366 803,376 793,372 736,345 727,338' -BedGlow

    $g=[Drawing.Graphics]::FromImage($stone)
    Draw-MaskedCrop $g $Atlas @(11,52,238,185) @(1067,374,154,103) @'
1093,403 1128,381 1144,374 1155,378 1194,402 1202,411 1199,418 1189,426
1177,433 1165,439 1154,445 1137,445 1123,440 1110,433 1098,425 1091,419 1091,410
'@
    Draw-MaskedCrop $g $Atlas @(11,52,238,185) @(1056,380,176,112) @'
1144,396 1178,405 1198,412 1199,418 1189,426 1177,433 1165,439
1154,445 1137,445 1123,440 1110,433 1098,425 1091,419 1091,413 1114,405
'@
    # Continue the flanking rows of masonry through the area behind the level plate.
    Draw-MaskedCrop $g $Field @(1098,441,25,30) @(1120,444,25,34) '1121,452 1127,446 1145,445 1145,478 1133,475 1127,470 1121,467 1119,457'
    Draw-MaskedCrop $g $Field @(1167,435,25,35) @(1145,444,25,34) '1145,445 1161,444 1169,451 1169,468 1163,473 1156,475 1145,478'
    $g.Dispose()
    Export-Prop $stone 'world/s05-landscape-bed-stone.png' '1067,416 1076,410 1131,377 1143,374 1156,377 1212,410 1221,415 1221,438 1215,445 1158,473 1145,477 1133,474 1075,445 1067,439' -BedGlow

    $g=[Drawing.Graphics]::FromImage($locked)
    Draw-MaskedCrop $g $Field @(568,493,38,39) @(606,491,47,45) '610,500 616,492 638,492 646,499 648,510 652,514 650,530 644,536 610,536 603,530 603,513'
    $g.Dispose()
    Export-Prop $locked 'world/s05-landscape-bed-locked.png' '548,517 554,510 617,478 627,475 637,477 698,509 705,516 705,540 696,547 639,575 628,579 616,575 555,546 548,539' -MobileBed
    Export-Prop $Field 'world/s05-landscape-lock.png' '610,510 614,507 615,499 621,494 627,493 635,494 641,499 642,507 647,510 650,515 650,531 646,536 612,536 607,532 606,515' -Hole '620,508 620,503 623,499 628,498 634,500 637,503 637,508'
    Export-Prop $Field 'world/s05-landscape-bed-grade-1.png' '613,446 619,444 639,444 645,446 648,450 648,464 644,468 639,470 616,470 610,466 609,460 609,450'
    Export-Prop $Field 'world/s05-landscape-bed-grade-2.png' '786,348 792,346 810,346 818,349 821,353 821,365 818,369 814,371 786,371 781,367 779,362 779,354'
    Export-Prop $Field 'world/s05-landscape-bed-grade-3.png' '1128,449 1133,446 1156,446 1164,448 1167,453 1167,468 1162,472 1127,472 1123,469 1121,464 1121,454'
  } finally {
    $wood.Dispose()
    $iron.Dispose()
    $stone.Dispose()
    $locked.Dispose()
  }
}

function Tidy-MobileSilhouette([string]$File,[scriptblock]$Keep) {
  $target=Join-Path $art "world/$File.png"
  $source=[Drawing.Bitmap]::new($target)
  $result=[Drawing.Bitmap]::new($source.Width,$source.Height,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g=[Drawing.Graphics]::FromImage($result)
  $g.DrawImageUnscaled($source,0,0)
  $g.Dispose()
  $source.Dispose()
  try {
    for($y=0;$y -lt $result.Height;$y++) {
      for($x=0;$x -lt $result.Width;$x++) {
        $ink=$result.GetPixel($x,$y)
        if($ink.A -gt 0 -and -not (& $Keep $ink $x $y)) { $result.SetPixel($x,$y,[Drawing.Color]::Transparent) }
      }
    }
    $result.Save($target,[Drawing.Imaging.ImageFormat]::Png)
  } finally { $result.Dispose() }
}

function Export-StoneBedClover($Tall,$Wide) {
  Export-Prop $Tall 'world/s05-mobile-clover-stone.png' @'
655,892 657,887 667,881 678,879 685,883 695,884 707,884 719,884 725,890
731,892 739,885 756,883 774,882 780,879 792,882 798,888 799,897 796,904
797,908 794,911 784,909 778,911 778,917 778,924 774,929 774,936 771,940
764,941 757,937 754,929 746,924 741,925 740,932 737,938 733,944 728,946
722,945 717,942 715,936 710,935 704,935 700,943 695,946 688,945 683,940
683,934 687,928 689,923 681,925 674,925 669,921 662,921 656,918 654,913
657,908 656,903 655,901
'@
  Export-Prop $Wide 'world/s05-landscape-clover-stone.png' @'
1093,409 1097,404 1104,401 1111,404 1121,405 1137,406 1146,409 1151,406
1170,404 1184,401 1192,404 1198,408 1199,417 1195,421 1187,420 1186,425
1185,431 1184,435 1179,435 1174,430 1169,433 1169,439 1166,443 1159,443
1154,439 1149,444 1142,445 1137,443 1133,438 1128,437 1123,443 1116,443
1112,438 1111,432 1108,432 1104,429 1099,429 1095,425 1094,420 1095,416
'@
  $leafInk={param($ink,$x,$y) $ink.G -gt $ink.R+5}
  Tidy-MobileSilhouette 's05-mobile-clover-stone' $leafInk
  Tidy-MobileSilhouette 's05-landscape-clover-stone' $leafInk
}

function Export-MobileGarden($Tall,$Wide,$Actions) {
  Export-Prop $Tall 'world/s05-mobile-greenhouse.png' @'
42,231 54,201 77,169 102,147 135,132 159,128 195,142 221,145 268,154
258,141 249,130 260,135 272,138 281,127 286,120 297,124 303,137 304,150
315,134 331,131 331,138 317,153 334,151 349,156 348,163 332,168 343,174
351,184 370,194 386,209 393,222 407,226 407,243 402,246 401,312 399,326
405,332 404,347 391,356 372,365 355,364 339,377 311,378 291,383 258,383
232,391 198,391 181,387 169,389 156,394 141,391 134,386 128,366 123,353
110,355 91,366 74,369 65,365 66,348 64,330 68,314 81,311 85,237 61,231 48,236
'@
  Export-Prop $Tall 'world/s05-mobile-stall.png' @'
488,224 489,213 503,192 521,174 530,168 529,154 536,148 551,149 584,145
635,141 713,139 725,134 739,134 750,140 754,151 750,162 790,197 798,208
798,224 794,234 788,237 783,232 782,313 788,318 789,330 781,335 780,355
785,360 774,365 732,371 704,376 665,379 629,385 599,386 576,390 557,387
542,382 534,376 530,367 516,374 498,377 479,376 466,373 455,364 452,339
454,321 457,308 460,303 459,293 466,285 484,278 505,278 514,281 512,212
498,220 493,226
'@
  Export-Prop $Wide 'world/s05-mobile-landscape-greenhouse.png' @'
598,100 604,83 615,65 628,45 641,32 651,19 655,8 677,5 694,9 731,13
745,21 751,12 761,11 769,2 776,11 788,8 803,14 788,21 804,24 817,25
815,30 806,36 819,38 826,47 836,52 846,63 845,73 839,73 839,121 846,123
842,136 837,143 809,146 746,157 699,161 688,162 676,158 670,162 658,164
650,160 639,160 634,153 631,149 617,154 607,148 607,135 603,123 609,119
616,114 620,105 617,92 607,90
'@
  Export-Prop $Wide 'world/s05-mobile-landscape-stall.png' @'
944,51 957,38 969,29 969,21 975,15 992,17 1017,14 1061,13 1096,12
1104,6 1113,7 1122,13 1123,20 1117,23 1148,47 1153,55 1151,65 1147,68
1140,63 1141,106 1145,110 1143,119 1138,121 1137,141 1120,145 1072,149
1048,153 1022,155 988,156 977,151 970,142 959,145 939,153 928,151 919,145
916,134 915,120 916,113 918,102 924,95 938,90 953,91 960,94 960,56 952,64
945,68 943,64
'@
  Export-Prop $Wide 'world/s05-mobile-helper.png' @'
289,253 296,245 309,241 325,239 341,246 355,253 371,264 384,274 395,286
401,299 401,311 396,321 390,326 393,336 389,340 395,348 389,356 379,354
378,368 371,373 362,373 357,366 353,375 346,380 337,379 332,374 329,369
329,364 317,366 307,362 307,357 313,350 302,354 299,351 301,345 308,334
314,328 305,330 292,329 287,323 287,313 290,300 292,286 294,277 292,271
288,264 288,259
'@
  Export-MobileBedMaterials $Tall $Wide
  Export-BedShadow
  Export-StoneBedClover $Tall $Wide
  Export-Prop $Tall 'world/s05-mobile-sprout.png' @'
310,537 315,533 324,534 331,537 337,543 342,548 347,539 355,533 365,532
372,534 372,542 367,551 359,558 351,560 345,561 343,574 338,574 338,560
329,558 319,554 313,546
'@
  Export-Prop $Tall 'world/s05-mobile-strawberry-ripe.png' @'
49,550 56,538 63,533 58,526 67,521 67,510 75,506 84,509 88,504 98,504
109,496 117,500 126,511 141,519 159,518 172,511 175,505 181,507 187,503
192,508 200,506 198,517 210,525 217,533 220,542 220,549 213,555 206,562
207,569 199,581 188,589 183,590 174,583 169,575 158,577 156,588 146,597
139,602 132,602 121,594 114,582 113,574 104,574 101,582 93,584 83,580
76,578 69,570 64,563 55,562 48,557
'@
  Export-Prop $Actions 'world/s05-mobile-strawberry-leaves.png' @'
648,398 651,395 650,391 656,388 660,389 664,383 670,382 676,384 681,382
688,386 692,383 697,384 702,386 708,385 715,389 717,394 716,400 712,402
711,408 705,412 702,413 698,418 693,420 688,418 685,415 682,420 677,421
672,416 667,417 664,412 659,412 656,407 652,406 648,404
'@
  Export-Prop $Tall 'world/s05-mobile-sunflower-ripe.png' @'
484,499 492,499 500,504 507,511 514,510 522,511 529,515 533,520
537,514 542,511 547,512 548,517 545,524 543,526 547,529 547,533
540,537 537,537 541,541 540,546 535,549 538,547 545,548 552,552
557,556 561,561 564,568 564,574 560,572 553,570 546,573 539,572
531,568 529,566 526,570 525,577 525,585 523,589 518,589 517,586
517,579 515,573 510,570 507,568 503,570 497,573 490,573 485,572
478,574 476,575 477,569 478,562 483,554 488,550 492,548 487,548
481,545 480,540 483,535 477,532 475,529 476,525 483,521 479,518
477,513 479,510 486,510 484,505
'@
  $radishLeaves=@'
643,528 644,518 652,514 663,516 669,509 679,512 688,516 692,508 701,512
711,510 715,516 720,507 729,506 736,513 742,508 749,512 758,506 766,505
774,511 776,516 785,513 792,518 790,527 783,534 778,535 777,542 771,549
765,554 758,554 755,563 748,567 744,574 740,581 734,581 733,570 728,565
725,558 721,569 718,577 714,580 710,579 707,569 701,566 699,557 696,557
694,568 689,575 685,575 682,567 678,557 671,552 660,549 654,545 650,537
'@
  Export-Prop $Tall 'world/s05-mobile-radish-leaves.png' $radishLeaves
  Export-Prop $Tall 'world/s05-mobile-radish-ripe.png' ($radishLeaves.Replace('755,563 748,567 744,574 740,581 734,581 733,570 728,565','755,567 751,580 748,589 737,597 728,594 724,586 728,576 729,568').Replace('721,569 718,577 714,580 710,579 707,569','721,573 723,584 718,596 709,604 698,602 694,594 698,583 705,573').Replace('694,568 689,575 685,575 682,567','695,578 692,588 686,593 677,591 673,585 675,575 681,567'))
  Export-Prop $Tall 'world/s05-mobile-clover-leaves.png' @'
50,712 53,705 58,700 63,702 72,694 79,697 87,696 91,694 98,700 106,697
111,699 117,693 126,696 132,692 137,698 145,698 149,692 156,693 162,698
172,697 181,697 185,703 193,707 194,714 188,717 197,724 192,729 183,731
181,740 177,745 167,743 161,752 159,766 152,772 144,769 139,754 133,752
130,768 122,773 115,767 113,755 106,756 105,765 98,769 91,763 89,753
80,753 79,744 70,745 67,738 60,736 57,732 58,723 52,720
'@
  Export-Prop $Tall 'world/s05-mobile-withered.png' @'
243,720 249,710 258,703 267,694 275,691 282,686 288,680 297,680 304,674
313,672 323,675 333,674 342,677 354,675 365,679 371,686 372,692 364,691
360,697 374,699 381,706 393,715 393,720 382,716 376,711 369,712 379,721
384,731 386,745 381,747 377,739 371,732 366,720 357,716 357,724 364,730
368,743 366,753 362,750 359,740 353,733 348,739 350,749 343,751 340,738
334,731 329,735 327,749 330,758 337,755 340,760 337,768 329,768 323,764
315,771 310,769 307,762 302,766 295,767 293,761 298,754 304,753 310,754
311,744 315,733 313,724 307,723 300,735 296,745 289,748 286,743 291,733
295,723 304,712 300,706 293,712 287,717 282,731 277,739 271,739 267,734
271,721 277,713 274,707 268,708 262,717 252,723 243,725
'@
  Export-Prop $Tall 'world/s05-mobile-marker-basket.png' @'
153,435 167,436 180,442 190,451 196,461 200,475 199,488 194,500 187,509
175,516 164,520 155,526 146,521 135,519 124,513 116,504 111,494 110,481
111,468 116,457 126,446 137,439
'@
  Export-Prop $Tall 'world/s05-mobile-marker-sunflower.png' @'
534,431 548,433 560,439 570,448 576,458 580,474 578,488 572,500 563,509
552,514 543,516 535,523 528,518 516,515 504,510 495,500 491,488 490,475
492,462 497,451 506,441 520,434
'@
  # Clear soil, badge and board pixels that touch the antialiased outlines.
  Tidy-MobileSilhouette 's05-mobile-clover-leaves' { param($ink,$x,$y) $ink.G -gt $ink.R+6 }
  Tidy-MobileSilhouette 's05-mobile-strawberry-leaves' { param($ink,$x,$y) $ink.G -gt $ink.R+4 }
  Tidy-MobileSilhouette 's05-mobile-radish-leaves' { param($ink,$x,$y) $ink.G -gt $ink.R+2 }
  Tidy-MobileSilhouette 's05-mobile-radish-ripe' { param($ink,$x,$y) $y -gt 50 -or $ink.G -gt $ink.R+2 }
  Tidy-MobileSilhouette 's05-mobile-withered' { param($ink,$x,$y) $ink.R -gt $ink.G }
  Tidy-MobileSilhouette 's05-mobile-sunflower-ripe' {
    param($ink,$x,$y)
    if ($y -ge 47 -and $ink.G -gt $ink.R+2) { return $true }
    if ($ink.R -gt 155 -and $ink.G -gt 108 -and $ink.B -lt 92) { return $true }
    # Keep the seed disk with its darker orange colours.
    return (($x-38)/18)* (($x-38)/18) + (($y-30)/18)*(($y-30)/18) -le 1 -and $ink.B -lt 105 -and $ink.R -gt $ink.G+7
  }
}

try {
  Export-MobileSkies $portrait $landscape
  Export-MobileControls $portrait
  Export-PortraitCliff $portrait
  Export-MobilePaths $portrait $landscape
  Export-MobileGarden $portrait $landscape $mobileActions
  Export-WideSky $desktop
  Export-Beds $desktop $actions
  Export-Plants $desktop $actions
  Export-Prop $desktop 'world/s05-ref-greenhouse.png' @'
567,5 581,4 589,9 592,12 619,20 632,19 666,28 669,25 658,18 661,13
674,17 679,22 677,11 678,4 683,4 690,13 692,21 698,15 706,11 714,11
716,15 708,23 700,27 716,25 725,27 734,32 730,36 722,37 732,44 738,51
735,55 740,60 756,77 762,68 773,69 773,78 767,81 768,150 771,156 765,164
751,170 722,174 695,177 667,180 633,186 616,190 604,189 599,193 585,195
574,194 567,190 562,183 548,183 533,186 517,182 504,176 502,160 505,153 513,149
510,144 516,141 510,138 512,128 502,126 495,120 498,110 506,109 507,101
509,93 501,99 498,94 490,97 490,92 484,94 487,86 486,79 492,73 496,69
500,66 491,65 487,60 491,55 500,52 509,54 510,48 516,45 523,49 525,54
543,35 560,24 561,17 561,10
'@

  Export-Prop $desktop 'world/s05-ref-stall.png' @'
907,33 910,22 918,19 926,22 936,23 1064,12 1071,7 1082,7 1087,15
1085,23 1084,26 1105,48 1115,58 1118,66 1116,75 1111,79 1105,76
1105,114 1114,118 1115,129 1106,131 1105,167 1097,173 1071,174 1028,178
981,181 960,185 947,183 938,180 922,174 911,171 903,178 886,181 866,179
856,174 851,165 849,158 847,147 848,131 850,121 851,114 859,108 869,106
887,105 898,106 899,80 901,66 894,68 889,67 886,63 891,57 909,41
'@

  Export-Prop $desktop 'world/s05-ref-helper.png' @'
155,303 161,295 169,291 182,288 200,289 215,294 223,299 237,304 249,313
261,326 269,338 275,350 277,364 274,376 263,386 252,393 258,401 262,410
269,416 268,423 262,425 254,423 249,423 249,437 245,444 236,444 232,438
232,432 224,433 221,444 218,450 209,450 204,444 203,437 195,436 184,438
176,432 177,428 184,421 179,420 173,419 180,411 187,401 176,402 166,398
159,392 155,381 154,367 158,353 164,340 170,327 161,315
'@

  Export-Prop $desktop 'world/s05-ref-bench.png' @'
1225,123 1233,112 1240,107 1248,107 1257,111 1268,111 1284,115 1308,123
1313,126 1321,125 1328,129 1330,136 1327,142 1321,146 1316,161 1308,171
1304,176 1300,195 1295,200 1284,197 1285,184 1278,180 1251,173 1225,166
1217,180 1203,178 1206,161 1200,157 1199,150 1204,143 1214,138
'@

  Export-Prop $desktop 'world/s05-ref-bridge-near.png' @'
1289,592 1300,585 1315,580 1316,551 1320,545 1317,540 1318,532 1323,528
1335,526 1345,528 1348,536 1356,534 1371,528 1388,518 1397,509 1400,502
1420,502 1424,507 1423,514 1420,519 1420,531 1437,541 1456,535 1467,533
1475,537 1471,542 1472,548 1459,552 1458,561 1451,566 1466,571 1477,566
1485,570 1483,575 1494,579 1491,587 1483,592 1475,598 1465,604 1457,616
1459,625 1465,632 1465,672 1462,677 1441,696 1417,709 1406,706 1397,694
1389,681 1378,672 1376,652 1378,644 1365,635 1352,628 1334,622 1316,614
1301,610 1290,599
'@

  Export-Prop $teaser 'world/s05-ref-bridge-far.png' @'
1152,537 1154,527 1159,517 1166,515 1169,507 1176,505 1184,509 1209,498
1227,487 1246,474 1248,466 1249,455 1256,451 1267,451 1274,455 1277,460
1275,467 1279,474 1275,483 1288,491 1307,502 1310,496 1318,494 1328,496
1339,503 1343,510 1340,519 1341,546 1345,549 1351,554 1366,561 1367,578
1365,597 1354,612 1344,632 1327,649 1299,669 1281,674 1250,664 1224,648
1222,614 1211,609 1209,605 1217,596 1229,588 1215,585 1204,584 1194,591
1183,590 1182,585 1187,578 1196,570 1193,561 1185,557 1182,553 1189,544
1197,541 1191,537 1187,530 1190,525 1207,516 1199,518 1180,523 1170,531
1161,539
'@

  $valleyBank = @'
1672,83 1642,88 1617,97 1594,104 1584,116 1567,133 1547,143 1538,160 1523,178
1507,187 1500,214 1505,235 1517,251 1513,257 1500,258 1473,259 1453,275 1427,288
1394,293 1372,303 1364,323 1330,343 1312,355 1304,377 1283,401 1270,427 1278,446
1278,478 1307,494 1345,494 1347,553 1370,564 1369,597 1346,626 1323,659 1292,672
1315,705 1359,726 1401,738 1445,749 1494,766 1538,769 1574,789 1617,797 1672,807
1672,779 1570,773 1546,748 1531,708 1533,629 1535,593 1550,562 1672,552
'@
  Export-Prop $teaser 'world/s05-ref-valley-bank.png' $valleyBank 18

  Export-Prop $plant 'ui/s05-ref-strawberries.png' @'
1241,298 1248,291 1261,284 1276,280 1274,273 1277,270 1287,269 1300,272
1307,277 1311,273 1316,273 1317,278 1321,271 1330,262 1341,256 1350,254
1351,265 1348,277 1352,278 1361,278 1373,280 1383,285 1389,291 1384,297
1372,303 1374,309 1380,318 1384,331 1384,344 1382,354 1376,363 1368,366
1356,365 1341,361 1329,353 1319,343 1311,351 1299,359 1287,365 1276,366
1266,363 1259,356 1255,343 1254,329 1255,317 1258,307 1250,306 1244,302
'@

  Export-Prop $desktop 'world/s05-ref-paver-1.png' @'
580,712 581,704 589,699 601,697 622,697 635,700 640,706 640,714
634,721 622,724 603,724 589,721 583,717
'@
  Export-Prop $desktop 'world/s05-ref-paver-2.png' @'
744,708 748,701 756,697 769,695 785,695 798,697 804,702 806,708
801,715 794,721 783,724 768,724 755,720 747,715
'@
  Export-Prop $desktop 'world/s05-ref-paver-3.png' @'
908,710 912,704 921,700 931,698 948,698 961,701 969,708 968,715
961,722 949,726 933,727 918,722 910,717
'@

  $cliff = @'
229,599 250,605 263,621 285,635 312,650 337,666 372,684 397,700 427,713
451,719 489,724 537,727 587,729 639,732 699,730 760,732 831,734 900,735
969,731 1034,733 1090,732 1138,722 1185,712 1225,695 1251,685 1274,673
1308,667 1339,671 1369,670 1392,679 1406,694 1395,708 1377,727 1351,744
1318,764 1280,784 1247,800 1210,816 343,816 315,801 292,784 267,767
246,745 233,720 220,700 211,677 197,655 187,630 176,606 171,578 189,591
'@
  Export-Prop $desktop 'world/s05-ref-cliff.png' $cliff 25
} finally {
  $desktop.Dispose()
  $portrait.Dispose()
  $landscape.Dispose()
  $mobileActions.Dispose()
  $plant.Dispose()
  $actions.Dispose()
  $teaser.Dispose()
}
