param(
  [Parameter(Mandatory)][string]$References,
  [string]$Screenshots = "$PSScriptRoot/../test-results/s05",
  [string]$Baseline,
  [string]$Output = "$PSScriptRoot/../test-results/s05/pixel-diff"
)

$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
Add-Type -ReferencedAssemblies @([Drawing.Bitmap].Assembly.Location,[Drawing.Rectangle].Assembly.Location) -TypeDefinition @'
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class S05PixelDiff
{
    public static byte[] Read(Bitmap image)
    {
        var rect = new Rectangle(0, 0, image.Width, image.Height);
        var bits = image.LockBits(rect, ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        var pixels = new byte[bits.Stride * image.Height];
        try { Marshal.Copy(bits.Scan0, pixels, 0, pixels.Length); }
        finally { image.UnlockBits(bits); }
        return pixels;
    }

    public static Bitmap Heatmap(byte[] reference, byte[] game, int width, int height)
    {
        var image = new Bitmap(width, height, PixelFormat.Format32bppArgb);
        var rect = new Rectangle(0, 0, width, height);
        var bits = image.LockBits(rect, ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
        var pixels = new byte[reference.Length];
        for (int i = 0; i < pixels.Length; i += 4)
        {
            int change = 0;
            for (int c = 0; c < 3; c++) change = Math.Max(change, Math.Abs(reference[i+c]-game[i+c]));
            int hot = Math.Min(255, change * 2);
            pixels[i] = (byte)(13 + hot / 9);
            pixels[i+1] = (byte)(11 + hot * hot / 450);
            pixels[i+2] = (byte)(14 + hot * 9 / 10);
            pixels[i+3] = 255;
        }
        try { Marshal.Copy(pixels, 0, bits.Scan0, pixels.Length); }
        finally { image.UnlockBits(bits); }
        return image;
    }

    public static double[] Measure(byte[] reference, byte[] game, int width, int[] boxes)
    {
        double sum = 0;
        int count = 0, above = 0;
        // Per box: reference x, reference y, game x, game y, width, height.
        for (int box = 0; box < boxes.Length; box += 6)
        for (int y = 0; y < boxes[box+5]; y++)
        for (int x = 0; x < boxes[box+4]; x++)
        {
            int a = 4*((boxes[box+1]+y)*width+boxes[box]+x);
            int b = 4*((boxes[box+3]+y)*width+boxes[box+2]+x);
            int max = 0;
            for (int c = 0; c < 3; c++)
            {
                int delta = Math.Abs(reference[a+c]-game[b+c]);
                sum += delta;
                max = Math.Max(max, delta);
            }
            if (max > 24) above++;
            count++;
        }
        return new double[] { Math.Round(sum/(count*3),2), Math.Round(100.0*above/count,2), count };
    }

    public static double[] MeasureAlignedBed(byte[] reference, byte[] game, int width, int[] boxes)
    {
        // Local translation compensates for the staggered board and camera
        // registration. Every sample of one bed shares the same translation.
        double[] best = { double.PositiveInfinity, 0, 0, 0, 0 };
        var shifted = (int[])boxes.Clone();
        for (int dy=-6;dy<=6;dy++)
        for (int dx=-5;dx<=5;dx++)
        {
            for (int box=0;box<boxes.Length;box+=6)
            {
                shifted[box+2]=boxes[box+2]+dx;
                shifted[box+3]=boxes[box+3]+dy;
            }
            var delta=Measure(reference, game, width, shifted);
            if (delta[0]<best[0]) best=new double[] { delta[0], delta[1], delta[2], dx, dy };
        }
        return best;
    }
}
'@

function Read-Pixels($Path,$Width,$Height,[switch]$ExactSize) {
  $original=[Drawing.Bitmap]::new((Resolve-Path -LiteralPath $Path).Path)
  $resized=[Drawing.Bitmap]::new($Width,$Height)
  $g=[Drawing.Graphics]::FromImage($resized)
  try {
    if($ExactSize -and ($original.Width -ne $Width -or $original.Height -ne $Height)) {
      throw "Unexpected viewport for $Path. Expected ${Width}x${Height}."
    }
    $g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $g.PixelOffsetMode=[Drawing.Drawing2D.PixelOffsetMode]::Half
    $g.DrawImage($original,0,0,$Width,$Height)
    return ,([S05PixelDiff]::Read($resized))
  } finally { $g.Dispose(); $resized.Dispose(); $original.Dispose() }
}

$frames=@(
  @{Id='portrait'; Ref='03_MOBILE_PORTRAIT'; Game='portrait-reference-garden'; Size=@(390,844); Regions=[ordered]@{
    sky=@(0,0,0,0,390,9, 264,43,264,43,51,14, 304,836,304,836,80,8)
    frontCliff=@(35,605,35,605,290,45)
    cliffSurface=@(35,605,35,605,238,45)
    backPath=@(103,171,103,171,190,27)
    frontPath=@(26,539,26,539,338,40)
    emptyBed=@(46,407,34,409,28,21)
    bedWoodFront=@(26,422,15,423,13,9, 79,426,68,427,12,8)
    bedIronCorners=@(113,337,136,337,9,13, 184,335,207,335,8,13)
    bedStoneFront=@(302,433,271,433,13,8, 353,433,322,433,12,8)
    stoneLowerRight=@(347,435,316,435,12,10)
    bedStoneMasonry=@(299,423,268,423,11,7, 358,423,327,423,11,7)
    bedStoneClover=@(311,413,280,413,36,13)
    bedStoneGrade=@(319,436,288,436,24,16)
    stoneRearLowerEdge=@(207,271,183,271,12,10, 260,270,236,270,12,10, 233,292,209,292,15,7)
    stoneRearBlockFaces=@(204,258,180,258,14,12, 263,261,239,261,13,12)
    stoneRearSoil=@(211,261,187,261,9,10, 254,265,230,265,12,9, 232,271,208,271,12,5)
    stoneGroundContact=@(207,286,183,286,12,5, 261,285,237,285,9,5, 351,452,320,452,12,5)
    woodGroundContact=@(36,446,25,446,10,6)
    bedLock=@(43,476,74,476,33,33)
    emptyCard=@(12,679,12,679,366,70)
    resourceIcons=@(16,18,16,18,27,24, 114,14,114,14,26,27)
    navIcons=@(29,769,29,769,329,29)
  }},
  @{Id='landscape'; Ref='04_MOBILE_LANDSCAPE_LAYOUT'; Game='landscape-reference-garden'; Size=@(844,390); Regions=[ordered]@{
    sky=@(0,135,0,135,86,220, 695,0,695,0,92,55, 705,320,705,320,139,70)
    backPath=@(234,67,234,67,345,16)
    frontPath=@(226,261,226,261,345,27)
    emptyBed=@(276,183,265,187,23,14)
    bedWoodFront=@(258,194,248,198,13,8, 303,195,293,199,13,8)
    bedIronCorners=@(333,145,357,148,9,11, 391,144,415,147,9,11)
    bedStoneFront=@(496,200,475,204,11,7, 537,199,516,203,12,8)
    stoneLowerRight=@(535,199,514,203,12,9)
    bedStoneMasonry=@(492,193,471,197,10,7, 544,194,523,198,9,6)
    bedStoneClover=@(507,187,486,191,35,10)
    bedStoneGrade=@(513,204,492,208,20,13)
    stoneGroundContact=@(531,216,510,220,14,5, 496,215,475,219,13,5)
    woodGroundContact=@(265,209,255,213,11,5)
    bedLock=@(273,226,301,230,30,22)
    resourceIcons=@(14,17,14,17,29,25, 115,13,115,13,29,30)
    navIcons=@(188,328,188,328,455,28)
  }},
  @{Id='desktop'; Ref='01_DESKTOP_GARDEN'; Game='desktop-reference-garden'; Size=@(1366,768); Regions=[ordered]@{
    sky=@(3,110,3,110,31,410, 1220,106,1220,106,124,80, 1190,666,1190,666,174,96)
    woodGroundContact=@(397,550,443,548,17,7)
  }}
)
New-Item $Output -ItemType Directory -Force | Out-Null
function Save-Heatmap($Ref,$Game,$Width,$Height,$Filename) {
  $heat=[S05PixelDiff]::Heatmap($Ref,$Game,$Width,$Height)
  try { $heat.Save((Join-Path $Output $Filename),[Drawing.Imaging.ImageFormat]::Png) }
  finally { $heat.Dispose() }
}
$report=foreach($frame in $frames) {
  $w,$h=$frame.Size
  $ref=Read-Pixels (Join-Path $References "$($frame.Ref).png") $w $h
  $game=Read-Pixels (Join-Path $Screenshots "$($frame.Game).png") $w $h -ExactSize
  if($Baseline) {
    $before=Read-Pixels (Join-Path $Baseline "$($frame.Game).png") $w $h -ExactSize
    Save-Heatmap $ref $before $w $h "$($frame.Id)-before.png"
  }
  Save-Heatmap $ref $game $w $h "$($frame.Id).png"
  $regions=[ordered]@{wholeFrame=@(0,0,0,0,$w,$h)}+$frame.Regions
  foreach($region in $regions.GetEnumerator()) {
    $bed=$region.Key -eq 'emptyBed' -or $region.Key.StartsWith('bed')
    $step=if($bed) { [S05PixelDiff]::MeasureAlignedBed($ref,$game,$w,$region.Value) }
      else { [S05PixelDiff]::Measure($ref,$game,$w,$region.Value) }
    $row=[ordered]@{frame=$frame.Id; region=$region.Key; pixels=$step[2]; meanDelta=$step[0]; over24Percent=$step[1]}
    if($Baseline) {
      $prev=if($bed) { [S05PixelDiff]::MeasureAlignedBed($ref,$before,$w,$region.Value) }
        else { [S05PixelDiff]::Measure($ref,$before,$w,$region.Value) }
      $row.beforeMeanDelta=$prev[0]
      $row.beforeOver24Percent=$prev[1]
    }
    if($bed) {
      $row.alignment=@($step[3],$step[4])
      if($Baseline) { $row.beforeAlignment=@($prev[3],$prev[4]) }
    }
    [pscustomobject]$row
  }
}
$report | ConvertTo-Json | Set-Content (Join-Path $Output 'metrics.json')
$report | Format-Table -AutoSize
