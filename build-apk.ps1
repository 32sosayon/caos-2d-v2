# Genera el APK firmado (release). Requiere Node, JDK 21+ , Android SDK y una keystore propia (NO está en el repo).
# Uso: $env:CAOS_KS_PASS="..."; .\build-apk.ps1
param([string]$Ks = "C:\Users\Admin\Documents\saaaaa\keys\caos.keystore", [string]$Pass = $env:CAOS_KS_PASS)
Set-Location $PSScriptRoot
$env:ANDROID_HOME = "C:\Users\Admin\AndroidSdk"
$env:JAVA_HOME = "C:\toolchain\jdk-25.0.5.1+2"   # Capacitor 8 exige Java 21+; con JDK 25 hace falta Gradle 9.1
$env:CAOS_KS = $Ks; $env:CAOS_KS_PASS = $Pass
npm run build
if (-not (Test-Path android)) { npx cap add android }   # tras añadir: copiar icons/ a android/app/src/main/res, firma en app/build.gradle y sdk.dir=C:/Users/Admin/AndroidSdk en local.properties
npx cap sync android
$w = "android\gradle\wrapper\gradle-wrapper.properties"
(Get-Content $w) -replace "gradle-8.14.3-all", "gradle-9.1.0-bin" | Set-Content $w
Push-Location android
.\gradlew.bat assembleRelease
Pop-Location
Copy-Item android\app\build\outputs\apk\release\app-release.apk apk\caos-2d-v2.apk -Force
& "$env:ANDROID_HOME\build-tools\35.0.1\apksigner.bat" verify --verbose apk\caos-2d-v2.apk
