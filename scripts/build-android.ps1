<#
Builds an Android app file (.apk) on Windows and puts it in builds/.

  npm run build:android                       a finished app for a phone
  npm run build:android -- -Mode debug -Abi x86_64    for the emulator, talks to "npm start"

Why not simply "expo run:android": the C++ parts make very long file names, and
Windows gives up at 260 letters. So the project is copied to a short folder
first and built there. The copy is only a workbench: delete it whenever you like.
Needs Android Studio (for its SDK) and Java 17 or newer.
#>
param(
  [ValidateSet('debug', 'release')][string]$Mode = 'release',
  [string]$Abi = 'arm64-v8a',
  [string]$Bench = 'C:\ma',
  # Shrinks the app for a store. Needs more memory and several minutes more.
  [switch]$Small,
  [switch]$Clean
)
$ErrorActionPreference = 'Continue'
$src = Split-Path $PSScriptRoot
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk" }
if (-not (Test-Path $env:ANDROID_HOME)) { Write-Error "Android SDK not found at $env:ANDROID_HOME. Install Android Studio first."; exit 1 }
if (-not $env:JAVA_HOME) { $env:JAVA_HOME = (Get-Command java).Source | Split-Path | Split-Path }
$env:EXPO_NO_TELEMETRY = '1'

"Copying to $Bench"
New-Item -ItemType Directory -Force $Bench | Out-Null
robocopy $src $Bench /MIR /XD node_modules android ios x .git .expo dist builds .sprites workshop tests docs .claude /XF *.log /NFL /NDL /NJH /NJS /NP | Out-Null
Set-Location $Bench
$lock = (Get-FileHash package-lock.json).Hash
$stamp = "$Bench\node_modules\.ma-lock"
if (-not (Test-Path $stamp) -or (Get-Content $stamp) -ne $lock) {
  'Installing packages'
  # Only what changed: a clean install would throw away half an hour of compiled parts.
  if (Test-Path "$Bench\node_modules") { npm install --no-audit --no-fund --prefer-offline } else { npm ci --no-audit --no-fund --prefer-offline }
  if ($LASTEXITCODE) { exit $LASTEXITCODE }
  $lock | Set-Content $stamp
}
node scripts/patch-skia.mjs
if ($Clean) { npx expo prebuild -p android --clean --no-install } else { npx expo prebuild -p android --no-install }
if ($LASTEXITCODE) { exit $LASTEXITCODE }

# Gentle on a laptop with 16 GB.
$gp = "$Bench\android\gradle.properties"
(Get-Content $gp) -replace '^org.gradle.jvmargs=.*', 'org.gradle.jvmargs=-Xmx2048m -XX:MaxMetaspaceSize=768m -Dfile.encoding=UTF-8' | Set-Content $gp
Set-Location "$Bench\android"
$task = if ($Mode -eq 'release') { ':app:assembleRelease' } else { ':app:assembleDebug' }
'Building. The first time takes about half an hour, later ones a few minutes.'
$shrink = if ($Small) { 'true' } else { 'false' }
& .\gradlew.bat $task "-PreactNativeArchitectures=$Abi" "-Pandroid.enableMinifyInReleaseBuilds=$shrink" "-Pandroid.enableShrinkResourcesInReleaseBuilds=$shrink" --max-workers=2 --console=plain --init-script "$src\scripts\gentle.init.gradle" 2>&1 |
  Tee-Object -FilePath "$Bench\gradle.log" | Select-String -Pattern '^BUILD|FAILED|error:|What went wrong|Could not' | Select-Object -Last 40
$code = $LASTEXITCODE
& .\gradlew.bat --stop | Out-Null
if ($code) { "Build failed. The whole story is in $Bench\gradle.log"; exit $code }

New-Item -ItemType Directory -Force "$src\builds" | Out-Null
$out = "$src\builds\mio-amore-$Mode-$($Abi -replace ',', '+').apk"
Copy-Item "$Bench\android\app\build\outputs\apk\$Mode\app-$Mode.apk" $out -Force
"Done: $out ($([math]::Round((Get-Item $out).Length / 1MB)) MB)"
