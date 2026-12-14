@echo off
title Multi-Site PP Search & Google Sheets Exporter - Windows Desktop (.EXE) Builder
color 0D

echo ============================================================================
echo   MULTI-SITE PP SEARCH ^& GOOGLE SHEETS EXPORTER - WINDOWS .EXE BUILDER
echo   Includes: 3-Tier Persistent Disk Cache + IndexedDB + HTTP Keep-Alive Pool
echo ============================================================================
echo.

where node >nul 2>nul
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Node.js is not installed. Please install Node.js 20+ from https://nodejs.org/
    pause
    exit /b 1
)

echo [1/3] Installing dependencies and Electron packaging tools...
call npm install
call npm install --save-dev electron electron-builder

echo.
echo [2/4] Bundling Express scraper backend (backend/server.mjs)...
call node scripts/Bundle-Backend.mjs
if %ERRORLEVEL% NEQ 0 (
    echo [ERROR] Failed to bundle backend/server.mjs.
    pause
    exit /b 1
)

echo.
echo [3/4] Building optimized production frontend bundle (Vite)...
call npm run build

echo.
echo [4/4] Packaging Windows Desktop Installer (.exe) and Portable executable...
call npx electron-builder --win --x64

echo.
echo ============================================================================
echo   SUCCESS! Your Windows .EXE Installer and Portable App are ready inside:
echo   .\release\
echo ============================================================================
pause
