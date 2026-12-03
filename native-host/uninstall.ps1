$hostName = "com.tack.ytdlp"
foreach ($key in @(
  "HKCU:\Software\Google\Chrome\NativeMessagingHosts\$hostName",
  "HKCU:\Software\Microsoft\Edge\NativeMessagingHosts\$hostName"
)) {
  if (Test-Path $key) {
    Remove-Item -Path $key -Force
    Write-Host "Removed $key"
  }
}
$manifestPath = Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) "$hostName.json"
if (Test-Path $manifestPath) { Remove-Item $manifestPath -Force }
