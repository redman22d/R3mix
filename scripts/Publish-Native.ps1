<#
.SYNOPSIS
    Publishes a self-contained Windows x64/ARM64 Release build of Remix R3 Native (WinUI 3)
    with a privately bundled backend/node.exe and backend/server.mjs.
#>
[CmdletBinding()]
param(
    [ValidateSet("x64", "ARM64")]
    [string]$Platform = "x64",

    [string]$TargetFramework = ""
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $RepoRoot

if ([string]::IsNullOrWhiteSpace($TargetFramework)) {
    $sdksRaw = & dotnet --list-sdks 2>&1
    $supportedMajors = @()
    foreach ($line in $sdksRaw) {
        if ($line -match '^(\d+)\.') {
            $major = [int]$Matches[1]
            if ($major -ge 8 -and $major -le 10) {
                $supportedMajors += $major
            }
        }
    }
    if ($supportedMajors.Count -gt 0) {
        $selectedMajor = ($supportedMajors | Sort-Object -Descending | Select-Object -First 1)
    } else {
        $selectedMajor = 8
    }
    $TargetFramework = "net$selectedMajor.0-windows10.0.22621.0"
}

$Rid = "win-$($Platform.ToLower())"
$PublishDir = Join-Path $RepoRoot "publish\RemixR3-$Rid"

Write-Host "============================================================" -ForegroundColor Magenta
Write-Host " PUBLISHING SELF-CONTAINED WINUI 3 APP ($Rid | $TargetFramework)" -ForegroundColor Magenta
Write-Host "============================================================" -ForegroundColor Magenta

# Run Build-Native.ps1 first to ensure backend/server.mjs and backend/node.exe are up to date
& (Join-Path $PSScriptRoot "Build-Native.ps1") -Configuration "Release" -Platform $Platform -TargetFramework $TargetFramework

if (Test-Path $PublishDir) {
    Remove-Item -Path $PublishDir -Recurse -Force
}

Write-Host "Publishing self-contained WinUI 3 binary to $PublishDir..." -ForegroundColor Yellow
& dotnet publish "src/RemixR3.App/RemixR3.App.csproj" `
    -c Release `
    -r $Rid `
    /p:Platform=$Platform `
    /p:TargetFramework=$TargetFramework `
    /p:SelfContained=true `
    /p:WindowsAppSDKSelfContained=true `
    /p:WindowsPackageType=None `
    -o $PublishDir

if ($LASTEXITCODE -ne 0) {
    throw "dotnet publish failed with exit code $LASTEXITCODE"
}

# Ensure backend/node.exe and backend/server.mjs exist inside publish folder
$PublishedBackendDir = Join-Path $PublishDir "backend"
New-Item -ItemType Directory -Force -Path $PublishedBackendDir | Out-Null

if (Test-Path (Join-Path $RepoRoot "backend\server.mjs")) {
    Copy-Item (Join-Path $RepoRoot "backend\server.mjs") -Destination (Join-Path $PublishedBackendDir "server.mjs") -Force
}
if (Test-Path (Join-Path $RepoRoot "backend\node.exe")) {
    Copy-Item (Join-Path $RepoRoot "backend\node.exe") -Destination (Join-Path $PublishedBackendDir "node.exe") -Force
}

Write-Host "============================================================" -ForegroundColor Green
Write-Host " SELF-CONTAINED PUBLISH COMPLETE!" -ForegroundColor Green
Write-Host " Output Folder : $PublishDir" -ForegroundColor Green
Write-Host " Executable    : $(Join-Path $PublishDir 'RemixR3.exe')" -ForegroundColor Green
Write-Host " User AppData  : %LOCALAPPDATA%\RemixR3\" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green

