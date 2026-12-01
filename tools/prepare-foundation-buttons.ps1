param(
    [string]$Source = '.visual-foundation-input/references/screens',
    [string]$Output = 'public/art/cozy-premium/ui/faces'
)

$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$references = @([Drawing.Bitmap].Assembly.Location, [Drawing.Color].Assembly.Location) + @(
    Get-ChildItem "$PSHOME/System.Private.Windows.*.dll" | Select-Object -ExpandProperty FullName)
Add-Type -ReferencedAssemblies $references -TypeDefinition @"
using System;
using System.Drawing;
using System.Drawing.Imaging;

public static class FoundationFace {
    public static void Save(Bitmap source, string path, int designWidth, int designHeight,
        int left, int top, int right, int bottom, int eraseLeft, int eraseTop, int eraseRight, int eraseBottom,
        int corner) {
        double sx = source.Width / (double)designWidth, sy = source.Height / (double)designHeight;
        int x = (int)Math.Round(left * sx), y = (int)Math.Round(top * sy);
        int width = (int)Math.Round(right * sx) - x, height = (int)Math.Round(bottom * sy) - y;
        int l = (int)Math.Round(eraseLeft * sx), r = (int)Math.Round(eraseRight * sx);
        int t = (int)Math.Round(eraseTop * sy), b = (int)Math.Round(eraseBottom * sy);
        using (var image = new Bitmap(width, height, PixelFormat.Format32bppArgb)) {
            for (int iy = 0; iy < height; iy++) {
                int row = y + iy;
                Color start = source.GetPixel(l, row), end = source.GetPixel(r, row);
                for (int ix = 0; ix < width; ix++) {
                    int column = x + ix;
                    Color color = source.GetPixel(column, row);
                    if (column > l && column < r && row >= t && row <= b) {
                        double fraction = (column - l) / (double)(r - l);
                        color = Color.FromArgb(
                            (int)Math.Round(start.R + (end.R - start.R) * fraction),
                            (int)Math.Round(start.G + (end.G - start.G) * fraction),
                            (int)Math.Round(start.B + (end.B - start.B) * fraction));
                    }
                    // Feather the crop into its matching panel without changing the button outline.
                    int edge = Math.Min(Math.Min(ix, width - 1 - ix), Math.Min(iy, height - 1 - iy));
                    int alpha = Math.Min(255, edge * 85);
                    if (corner > 0) {
                        // Trim the surrounding panel on controls that also appear on other backgrounds.
                        double dx = Math.Abs((ix + 0.5 - width / 2.0) / sx) - (width / sx / 2 - 2 - corner);
                        double dy = Math.Abs((iy + 0.5 - height / 2.0) / sy) - (height / sy / 2 - 2 - corner);
                        double distance = Math.Sqrt(Math.Pow(Math.Max(dx, 0), 2) + Math.Pow(Math.Max(dy, 0), 2)) - corner;
                        alpha = Math.Min(alpha, (int)(255 * Math.Clamp(1.8 - distance, 0, 1)));
                    }
                    image.SetPixel(ix, iy, Color.FromArgb(alpha, color));
                }
            }
            image.Save(path, ImageFormat.Png);
        }
    }
}
"@

$sourceDir = (Resolve-Path -LiteralPath $Source).Path
$outputDir = (New-Item -ItemType Directory -Force $Output).FullName

function Write-Faces($Reference, $Size, $Faces) {
    $image = [Drawing.Bitmap]::new((Join-Path $sourceDir "$Reference.png"))
    try {
        foreach ($face in $Faces) {
            $path = Join-Path $outputDir "$($face[0])-$Size.png"
            $design = if ($Size -eq 'wide') { @(1000, 563) } else { @(390, 845) }
            [FoundationFace]::Save($image, $path, $design[0], $design[1],
                $face[1], $face[2], $face[3], $face[4], $face[5], $face[6], $face[7], $face[8], [int]$face[9])
        }
    } finally {
        $image.Dispose()
    }
}

# Each entry gives the crop and the inner rectangle containing the original label.
# Menu icons, the close glyph, the selector arrow and switch position belong to the painted faces.
Write-Faces S02_menu_no_save_desktop wide @(
    @('new-first',118,205,460,290,240,225,431,263),
    @('settings-first',119,291,459,371,245,308,418,347)
)
Write-Faces S03_menu_with_save_desktop wide @(
    @('continue',118,203,460,292,240,215,429,273),
    @('new-save',119,293,459,370,244,309,420,350),
    @('settings-save',119,372,460,449,246,388,415,428)
)
Write-Faces S02_menu_no_save_portrait tall @(
    @('new-first',28,629,362,704,144,647,326,683),
    @('settings-first',28,704,362,767,147,715,318,749)
)
Write-Faces S03_menu_with_save_portrait tall @(
    @('continue',28,546,362,628,143,555,331,611),
    @('new-save',28,628,362,692,147,639,318,675),
    @('settings-save',28,692,362,755,147,702,319,739)
)

# Tab faces are shared by tabs with different icons, so remove the complete caption and icon.
Write-Faces S04_settings_desktop wide @(
    @('tab-selected',146,165,341,231,157,178,286,217),
    @('tab-idle',146,231,340,293,158,242,267,278),
    @('close',776,114,820,157,0,0,0,0,8),
    @('language',647,179,811,219,679,188,759,208,17),
    @('switch-on',733,240,809,280,0,0,0,0,17),
    @('switch-off',732,364,809,404,0,0,0,0,17)
)
Write-Faces S04_settings_portrait tall @(
    @('tab-selected',22,383,198,438,32,393,155,427),
    @('tab-idle',196,383,370,439,211,393,309,426),
    @('close',324,333,366,374,0,0,0,0,8),
    @('language',221,518,357,553,247,524,317,545,14),
    @('switch-on',289,573,356,607,0,0,0,0,14),
    @('switch-off',289,679,356,714,0,0,0,0,14)
)
Write-Faces confirm_new_game_desktop wide @(
    @('cancel',293,318,488,384,338,332,444,362),
    @('confirm',490,318,709,384,509,332,695,362)
)
Write-Faces confirm_new_game_portrait tall @(
    @('cancel',32,431,183,481,68,442,151,465),
    @('confirm',185,431,357,481,199,442,347,466)
)
