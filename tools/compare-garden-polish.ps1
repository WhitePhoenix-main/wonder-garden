param(
  [string]$Root = "$PSScriptRoot/../test-results/garden-visual-polish",
  [string]$References,
  [switch]$Stage02,
  [switch]$GardenV3
)

$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$output=New-Item (Join-Path $Root 'comparisons') -ItemType Directory -Force
if ($GardenV3) {
  $names=@('1366x768','390x844','844x390') | ForEach-Object {
    "S02-mixed-$_","S04-tall-$_","S11-plant-card-$_","S16-valley-limit-$_"
  }
} elseif ($Stage02) {
  $names=Get-ChildItem (Join-Path $Root 'after') -Filter 'S*.png' -File |
    Where-Object { Test-Path (Join-Path $Root "before/$($_.Name)") } |
    Select-Object -ExpandProperty BaseName
} else {
  $names=@(
    (1920,1080),(1366,768),(844,390),(932,430),(667,375),(390,844),(430,932),(360,640)
  ) | ForEach-Object { "reference-$($_[0])x$($_[1])" }
  $names+=@('tall-844x390','ready-667x375','quick-667x375','bridge-844x390','resources-360x640','plant-card-390x844')
}

foreach($name in $names) {
  $files=@(
    @{Name='До'; Path=Join-Path $Root "before/$name.png"},
    @{Name='После'; Path=Join-Path $Root "after/$name.png"}
  )
  if($References) {
    $ref=switch($name.Replace('S02-mixed-', 'reference-')) {
      'reference-1366x768' {'01_DESKTOP_GARDEN.png'}
      'reference-844x390' {'04_MOBILE_LANDSCAPE_LAYOUT.png'}
      'reference-390x844' {'03_MOBILE_PORTRAIT.png'}
      'S10-bed-card-1366x768' {'06_DESKTOP_BED_CARD.png'}
      'S11-plant-card-1366x768' {'05_DESKTOP_PLANT_CARD.png'}
      'S16-valley-limit-1366x768' {'11_VALLEY_TEASER.png'}
    }
    if($ref) { $files=@(@{Name='Референс'; Path=Join-Path $References $ref})+$files }
  }
  $images=[Collections.Generic.List[Drawing.Bitmap]]::new()
  try {
    foreach($file in $files) { $images.Add([Drawing.Bitmap]::new((Resolve-Path -LiteralPath $file.Path).Path)) }
    $game=$images[$images.Count-1]
    $w=[Math]::Min(840,$game.Width)
    $h=[int]($game.Height*$w/$game.Width)
    $gutter=10
    $sheet=[Drawing.Bitmap]::new(($w+$gutter)*$files.Count+$gutter,$h+40)
    $g=[Drawing.Graphics]::FromImage($sheet)
    $font=[Drawing.Font]::new('Arial',11)
    try {
      $g.Clear([Drawing.Color]::FromArgb(245,235,216))
      $g.InterpolationMode=[Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
      for($i=0;$i -lt $files.Count;$i++) {
        $x=$gutter+$i*($w+$gutter)
        $g.DrawString($files[$i].Name,$font,[Drawing.Brushes]::Black,$x,8)
        $g.DrawImage($images[$i],$x,30,$w,$h)
      }
      $sheet.Save((Join-Path $output.FullName "$name.png"),[Drawing.Imaging.ImageFormat]::Png)
    } finally { $font.Dispose();$g.Dispose();$sheet.Dispose() }
  } finally { foreach($image in $images) { $image.Dispose() } }
}
