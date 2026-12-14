<#
.SYNOPSIS
    Builds the Remix R3 True Native WinUI 3 Windows x64/ARM64 Desktop Application (RemixR3.Native.sln).
.DESCRIPTION
    1. Auto-detects installed .NET 8, 9, or 10 SDK and selects matching Windows TargetFramework.
    2. Bundles server.ts into backend/server.mjs and copies local node.exe into backend/node.exe.
    3. Restores NuGet packages and compiles src/RemixR3.App/RemixR3.App.csproj with consistent Platform/RID flags.
#>
[CmdletBinding()]
param(
    [ValidateSet("Debug", "Release")]
    [string]$Configuration = "Release",

    [ValidateSet("x64", "ARM64")]
    [string]$Platform = "x64",

    [string]$TargetFramework = ""
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $RepoRoot

$Rid = "win-$($Platform.ToLower())"

Write-Host "============================================================" -ForegroundColor Cyan
Write-Host " REMIX R3 - NATIVE WINUI 3 BUILD ($Configuration | $Platform)" -ForegroundColor Cyan
Write-Host "============================================================" -ForegroundColor Cyan

# Step 1: Verify .NET SDK and auto-detect highest supported major version (8, 9, or 10)
if (-not (Get-Command "dotnet" -ErrorAction SilentlyContinue)) {
    throw ".NET SDK (dotnet.exe) was not found in PATH. Install .NET 8, 9, or 10 SDK from https://dot.net"
}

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

if ([string]::IsNullOrWhiteSpace($TargetFramework)) {
    if ($supportedMajors.Count -gt 0) {
        $selectedMajor = ($supportedMajors | Sort-Object -Descending | Select-Object -First 1)
    } else {
        $verLine = (& dotnet --version)
        if ($verLine -match '^(\d+)\.') {
            $selectedMajor = [int]$Matches[1]
            if ($selectedMajor -lt 8) { $selectedMajor = 8 }
            if ($selectedMajor -gt 10) { $selectedMajor = 10 }
        } else {
            $selectedMajor = 8
        }
    }
    $TargetFramework = "net$selectedMajor.0-windows10.0.22621.0"
}

$dotnetVersion = & dotnet --version
Write-Host "[1/4] Detected .NET SDK: $dotnetVersion -> TargetFramework: $TargetFramework" -ForegroundColor Green

# Step 2: Bundle server.ts -> backend/server.mjs & copy standalone node.exe
$BackendDir = Join-Path $RepoRoot "backend"
New-Item -ItemType Directory -Force -Path $BackendDir | Out-Null

if (Get-Command "node" -ErrorAction SilentlyContinue) {
    Write-Host "[2/4] Bundling Express scraper backend into backend/server.mjs..." -ForegroundColor Yellow
    & node "scripts/Bundle-Backend.mjs"
    if ($LASTEXITCODE -ne 0) {
        throw "Failed to bundle server.ts with scripts/Bundle-Backend.mjs"
    }

    $NodeExeSource = (Get-Command "node").Source
    $NodeExeTarget = Join-Path $BackendDir "node.exe"
    if ($NodeExeSource -and (Test-Path $NodeExeSource)) {
        Copy-Item -Path $NodeExeSource -Destination $NodeExeTarget -Force
        Write-Host "      Bundled private Node runtime -> backend/node.exe" -ForegroundColor Green
    }
} else {
    Write-Warning "node.exe not found on build machine; ensure backend/server.mjs and backend/node.exe are present before packaging."
}

# Step 3: Restore NuGet dependencies with matching Platform, RID, and TargetFramework
Write-Host "[3/4] Restoring NuGet packages for src/RemixR3.App/RemixR3.App.csproj ($Rid | $TargetFramework)..." -ForegroundColor Yellow
& dotnet restore "src/RemixR3.App/RemixR3.App.csproj" `
    -r $Rid `
    /p:Platform=$Platform `
    /p:TargetFramework=$TargetFramework

if ($LASTEXITCODE -ne 0) {
    throw "dotnet restore failed with exit code $LASTEXITCODE"
}

# Step 4: Build WinUI 3 Native App
Write-Host "[4/4] Building WinUI 3 XAML application ($Configuration | $Platform | $TargetFramework)..." -ForegroundColor Yellow
& dotnet build "src/RemixR3.App/RemixR3.App.csproj" `
    -c $Configuration `
    -r $Rid `
    /p:Platform=$Platform `
    /p:TargetFramework=$TargetFramework `
    --no-restore

if ($LASTEXITCODE -ne 0) {
    throw "WinUI 3 build failed with exit code $LASTEXITCODE"
}

Write-Host "============================================================" -ForegroundColor Green
Write-Host " BUILD SUCCEEDED: src/RemixR3.App/bin/$Platform/$Configuration/$TargetFramework/$Rid/" -ForegroundColor Green
Write-Host "============================================================" -ForegroundColor Green

