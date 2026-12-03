param(
  [Parameter(Mandatory = $true, HelpMessage = "Extension ID shown on chrome://extensions")]
  [ValidatePattern('^[a-p]{32}$')]
  [string]$ExtensionId,
  [switch]$Edge
)

# Registers the Tack YouTube native messaging host for the current user only
# (HKCU). Requires yt-dlp, ffmpeg and Node.js on PATH.

$ErrorActionPreference = "Stop"
$hostName = "com.tack.ytdlp"
$hostDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$manifestPath = Join-Path $hostDir "$hostName.json"

foreach ($tool in @("node", "yt-dlp", "ffmpeg")) {
  if (-not (Get-Command $tool -ErrorAction SilentlyContinue)) {
    Write-Warning "$tool was not found on PATH. Install it first (e.g. winget install yt-dlp.yt-dlp / Gyan.FFmpeg / OpenJS.NodeJS)."
  }
}

$manifest = [ordered]@{
  name            = $hostName
  description     = "Tack social video downloader - local yt-dlp bridge"
  path            = (Join-Path $hostDir "host.cmd")
  type            = "stdio"
  allowed_origins = @("chrome-extension://$ExtensionId/")
}
$json = $manifest | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText($manifestPath, $json, (New-Object System.Text.UTF8Encoding($false)))

$keys = @("HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName")
if ($Edge) { $keys += "HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\$hostName" }
foreach ($key in $keys) {
  New-Item -Path $key -Force | Out-Null
  Set-Item -Path $key -Value $manifestPath
  Write-Host "Registered $key"
}
Write-Host "Manifest: $manifestPath"
Write-Host "Done. Reload the extension on chrome://extensions, then reopen the side panel."
