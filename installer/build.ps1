# © 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0.
# Construit l'installateur Windows (installer\build\DomoCave-Setup-X.Y.Z.exe) et la version portable (DomoCave-portable-X.Y.Z.zip).
# Prérequis : Windows, PowerShell 5+, Inno Setup 6 (https://jrsoftware.org/isinfo.php). Node.js est téléchargé (node.exe officiel).
# Usage : powershell -ExecutionPolicy Bypass -File installer\build.ps1 [-NodeVersion 22.12.0]
param([string]$NodeVersion = '22.12.0')
$ErrorActionPreference = 'Stop'
$here = $PSScriptRoot; $root = Split-Path $here -Parent
$build = Join-Path $here 'build'; New-Item -ItemType Directory -Force -Path $build | Out-Null
$ver = (Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json).version
Write-Host "DomoCave $ver"

# 1. node.exe officiel, avec contrôle d'empreinte SHA-256
$nodeExe = Join-Path $build 'node.exe'
if (-not (Test-Path $nodeExe)) {
  $base = "https://nodejs.org/dist/v$NodeVersion"
  Invoke-WebRequest "$base/win-x64/node.exe" -OutFile $nodeExe
  $sums = (Invoke-WebRequest "$base/SHASUMS256.txt").Content -split "`n"
  $want = ($sums | Where-Object { $_ -match 'win-x64/node\.exe' } | Select-Object -First 1) -replace '\s.*', ''
  $got = (Get-FileHash $nodeExe -Algorithm SHA256).Hash.ToLower()
  if ($want -and $got -ne $want) { Remove-Item $nodeExe; throw "Empreinte de node.exe incorrecte ($got <> $want)" }
  Write-Host "node.exe v$NodeVersion verifie."
}

# 2. installateur
$iscc = @("${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe", "$env:ProgramFiles\Inno Setup 6\ISCC.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $iscc) { throw "Inno Setup 6 introuvable (https://jrsoftware.org/isdl.php)" }
& $iscc "/DAppVersion=$ver" (Join-Path $here 'domocave.iss')
if ($LASTEXITCODE -ne 0) { throw "ISCC a echoue ($LASTEXITCODE)" }

# 3. version portable (ZIP) : tout est dans un dossier, donnees dans le sous-dossier data
$stage = Join-Path $build 'portable\DomoCave'
if (Test-Path (Split-Path $stage)) { Remove-Item (Split-Path $stage) -Recurse -Force }
New-Item -ItemType Directory -Force -Path $stage | Out-Null
Copy-Item $nodeExe $stage
Copy-Item (Join-Path $root 'server.js'), (Join-Path $root 'package.json'), (Join-Path $root 'NOTICE.txt') $stage
Copy-Item (Join-Path $root 'public') (Join-Path $stage 'public') -Recurse
Copy-Item (Join-Path $root 'docs') (Join-Path $stage 'docs') -Recurse
Copy-Item (Join-Path $here 'DomoCave.vbs'), (Join-Path $here 'Stop-DomoCave.cmd'), (Join-Path $here 'domocave.ico') $stage
Set-Content (Join-Path $stage 'portable.flag') 'Version portable : les donnees sont enregistrees dans le dossier data.'
$zip = Join-Path $build "DomoCave-portable-$ver.zip"
if (Test-Path $zip) { Remove-Item $zip }
Compress-Archive -Path $stage -DestinationPath $zip
Write-Host "Termine :"; Get-ChildItem $build -Filter "DomoCave-*" | ForEach-Object { Write-Host "  $($_.FullName)" }
