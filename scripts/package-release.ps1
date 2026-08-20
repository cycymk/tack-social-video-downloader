param(
  [string]$Version
)

$repoRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$manifest = Get-Content -Raw -LiteralPath (Join-Path $repoRoot 'manifest.json') | ConvertFrom-Json
if (-not $Version) { $Version = $manifest.version }
if ($Version -ne $manifest.version) { throw "Version $Version does not match manifest version $($manifest.version)." }

$releaseFiles = @(
  'manifest.json',
  'background.js',
  'content.js',
  'content-helpers.js',
  'directory-store.js',
  'page-hook.js',
  'pixel-card.js',
  'popup.css',
  'popup.html',
  'popup.js',
  'shared.js',
  'theme.js',
  'LICENSE',
  'README.md'
)

$missing = $releaseFiles | Where-Object { -not (Test-Path -LiteralPath (Join-Path $repoRoot $_)) }
if ($missing) { throw "Missing release files: $($missing -join ', ')" }

$distPath = Join-Path $repoRoot 'dist'
New-Item -ItemType Directory -Path $distPath -Force | Out-Null
$archivePath = Join-Path $distPath "tack-social-video-downloader-v$Version.zip"
$absoluteFiles = $releaseFiles | ForEach-Object { Join-Path $repoRoot $_ }
Compress-Archive -LiteralPath $absoluteFiles -DestinationPath $archivePath -CompressionLevel Optimal -Force

Write-Output $archivePath
