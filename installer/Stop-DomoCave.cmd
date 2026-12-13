@echo off
rem (c) 2026 Aymeric Barthaux-Pavlin. Licence AGPL-3.0.
rem Arrete uniquement le node.exe installe avec DomoCave (pas les autres programmes Node).
powershell -NoProfile -ExecutionPolicy Bypass -Command "$d='%~dp0'; Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.ExecutablePath -and $_.ExecutablePath.StartsWith($d, [StringComparison]::OrdinalIgnoreCase) } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }"
echo DomoCave est arrete.
timeout /t 2 >nul
