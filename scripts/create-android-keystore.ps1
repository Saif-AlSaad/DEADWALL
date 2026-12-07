param(
  [string]$OutDir = "release-keystore",
  [string]$Alias = "deadwall"
)

$ErrorActionPreference = "Stop"

$keytool = Get-Command keytool -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source
if (-not $keytool) {
  Write-Error "keytool.exe not found on PATH. Ensure JDK 21/22 bin folder is installed and on PATH."
}

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$ksPath = Join-Path $OutDir "deadwall-release.jks"
if (Test-Path $ksPath) {
  Write-Error "Keystore already exists at $ksPath. Remove it manually first if you really intend to replace it."
}

$pass = Read-Host "Enter a keystore password (min 6 chars)" -AsSecureString
$plainPass = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($pass))
if ($plainPass.Length -lt 6) {
  Write-Error "Password must be at least 6 characters."
}

& $keytool -genkeypair `
  -v `
  -keystore $ksPath `
  -alias $Alias `
  -keyalg RSA `
  -keysize 2048 `
  -validity 10000 `
  -storepass $plainPass `
  -keypass $plainPass `
  -dname "CN=DEADWALL, OU=Game, O=SaifAlSaad, L=Dhaka, C=BD"

$b64 = [Convert]::ToBase64String([IO.File]::ReadAllBytes($ksPath))
$b64Path = Join-Path $OutDir "RELEASE_KEYSTORE_BASE64.txt"
Set-Content -Path $b64Path -Value $b64 -NoNewline

Write-Host ""
Write-Host "Keystore generated cleanly!" -ForegroundColor Green
Write-Host "1. Keep '$ksPath' backed up privately (NEVER commit it to git)."
Write-Host "2. Add these 4 secrets in GitHub -> Settings -> Secrets and variables -> Actions:"
Write-Host "   - RELEASE_KEYSTORE_BASE64   (contents of $b64Path)"
Write-Host "   - RELEASE_KEYSTORE_PASSWORD ($plainPass)"
Write-Host "   - RELEASE_KEY_ALIAS         ($Alias)"
Write-Host "   - RELEASE_KEY_PASSWORD      ($plainPass)"
