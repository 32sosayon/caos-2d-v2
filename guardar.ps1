# Uso: .\guardar.ps1 "mensaje de la version"
# Guarda ESTA version (caos-2d-v2) en git, la sube a GitHub y GitHub construye el APK.
param([string]$Mensaje = "nueva version")
Set-Location $PSScriptRoot
$gh = if (Get-Command gh -ErrorAction SilentlyContinue) { "gh" } else { "C:\Users\Admin\gh-cli\bin\gh.exe" }
& $gh auth status *> $null
if ($LASTEXITCODE -ne 0) { Write-Host "Falta iniciar sesion: & '$gh' auth login"; exit 1 }
if (Test-Path node_modules) { npm run build 2>&1 | Out-Null }
git add -A
git commit -m $Mensaje
if (-not (git remote)) { & $gh repo create caos-2d-v2 --private --source . --remote origin --push }
else { git pull --rebase origin main 2>$null; git push origin main }
Write-Host "Listo. El APK aparece en Releases en ~5 minutos."


