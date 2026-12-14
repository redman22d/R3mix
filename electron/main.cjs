/**
 * Electron Main Process Entry Point for Windows Desktop (.EXE) Application
 * Starts the embedded Express server locally, sets the persistent OS userData cache directory,
 * registers Windows System Tray & Global Boss-Key Hotkey (Ctrl+Shift+X),
 * and opens a native frameless Windows 11 desktop application window.
 */
const {
  app,
  BrowserWindow,
  shell,
  ipcMain,
  dialog,
  Tray,
  Menu,
  nativeImage,
  globalShortcut,
} = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const http = require('http');

let mainWindow = null;
let tray = null;
let serverProcess = null;
const DESKTOP_PORT = process.env.PORT || 3456;

// Set persistent OS cache path inside Windows %APPDATA%/MultiSitePPSearch/.cache
const userCachePath = path.join(app.getPath('userData'), '.cache');
process.env.R4_CACHE_DIR = userCachePath;
process.env.PORT = String(DESKTOP_PORT);
process.env.NODE_ENV = 'production';

function waitForServerReady(url, timeoutMs = 15000) {
  const start = Date.now();
  return new Promise((resolve) => {
    const check = () => {
      http
        .get(url, (res) => {
          if (res.statusCode && res.statusCode < 500) {
            resolve(true);
          } else if (Date.now() - start < timeoutMs) {
            setTimeout(check, 200);
          } else {
            resolve(false);
          }
        })
        .on('error', () => {
          if (Date.now() - start < timeoutMs) {
            setTimeout(check, 200);
          } else {
            resolve(false);
          }
        });
    };
    check();
  });
}

function startLocalBackendServer() {
  const fs = require('fs');
  const bundledCandidates = app.isPackaged
    ? [
        path.join(process.resourcesPath, 'backend', 'server.mjs'),
        path.join(__dirname, '..', 'backend', 'server.mjs'),
      ]
    : [path.join(__dirname, '..', 'backend', 'server.mjs')];

  const bundledServer = bundledCandidates.find((p) => fs.existsSync(p));
  const distCandidates = app.isPackaged
    ? [
        path.join(process.resourcesPath, 'dist'),
        path.join(__dirname, '..', 'dist'),
      ]
    : [path.join(__dirname, '..', 'dist')];
  const resolvedDistDir = distCandidates.find((p) => fs.existsSync(path.join(p, 'index.html'))) || path.join(__dirname, '..', 'dist');

  if (bundledServer) {
    serverProcess = spawn(process.execPath, [bundledServer], {
      cwd: path.dirname(bundledServer),
      env: {
        ...process.env,
        ELECTRON_RUN_AS_NODE: '1',
        HOST: '127.0.0.1',
        PORT: String(DESKTOP_PORT),
        R4_CACHE_DIR: userCachePath,
        R4_STATIC_DIR: resolvedDistDir,
        NODE_ENV: 'production',
      },
      stdio: 'ignore',
      windowsHide: true,
    });
    return;
  }

  const serverEntry = path.join(__dirname, '..', 'server.ts');
  const isWin = process.platform === 'win32';
  const npxCmd = isWin ? 'npx.cmd' : 'npx';

  serverProcess = spawn(npxCmd, ['tsx', serverEntry], {
    cwd: path.join(__dirname, '..'),
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: String(DESKTOP_PORT),
      R4_CACHE_DIR: userCachePath,
      R4_STATIC_DIR: resolvedDistDir,
      NODE_ENV: 'production',
    },
    stdio: 'ignore',
    windowsHide: true,
  });
}

function createSystemTray() {
  try {
    const fs = require('fs');
    const iconCandidates = [
      path.join(process.resourcesPath || '', 'public', 'favicon.ico'),
      path.join(__dirname, '..', 'public', 'favicon.ico'),
    ];
    const iconPath = iconCandidates.find((p) => p && fs.existsSync(p)) || iconCandidates[1];
    const icon = nativeImage.createFromPath(iconPath);
    tray = new Tray(icon);
    tray.setToolTip('Remix R3 — Multi-Site Media Studio (.EXE)');

    const contextMenu = Menu.buildFromTemplate([
      {
        label: 'Show / Hide Window (Ctrl+Shift+X)',
        click: () => {
          if (!mainWindow) return;
          if (mainWindow.isVisible()) {
            mainWindow.hide();
          } else {
            mainWindow.show();
            mainWindow.focus();
          }
        },
      },
      { type: 'separator' },
      {
        label: 'Open Local Disk Cache Folder',
        click: () => {
          shell.openPath(userCachePath);
        },
      },
      { type: 'separator' },
      {
        label: 'Quit Remix R3 Studio',
        click: () => {
          app.isQuiting = true;
          app.quit();
        },
      },
    ]);

    tray.setContextMenu(contextMenu);
    tray.on('double-click', () => {
      if (!mainWindow) return;
      if (mainWindow.isVisible()) {
        mainWindow.focus();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    });
  } catch (err) {
    console.warn('Tray creation skipped:', err);
  }
}

async function createDesktopWindow() {
  startLocalBackendServer();

  mainWindow = new BrowserWindow({
    width: 1560,
    height: 960,
    minWidth: 1024,
    minHeight: 680,
    frame: false,
    backgroundColor: '#0A0C12',
    title: 'Remix R3 — Multi-Site Media Studio',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  // Open external links (such as source galleries) in the user's default OS browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      if (!url.includes(`localhost:${DESKTOP_PORT}`) && !url.includes(`127.0.0.1:${DESKTOP_PORT}`)) {
        shell.openExternal(url);
        return { action: 'deny' };
      }
    }
    return { action: 'allow' };
  });

  const targetUrl = `http://127.0.0.1:${DESKTOP_PORT}`;
  await waitForServerReady(`${targetUrl}/api/health`, 20000);
  mainWindow.loadURL(targetUrl);

  createSystemTray();

  // Register global Boss-Key hotkey (Ctrl+Shift+X) to immediately hide/show window from anywhere in Windows
  try {
    globalShortcut.register('CommandOrControl+Shift+X', () => {
      if (!mainWindow) return;
      if (mainWindow.isVisible() && mainWindow.isFocused()) {
        mainWindow.hide();
      } else {
        mainWindow.show();
        mainWindow.focus();
      }
    });
  } catch {}

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('desktop:get-info', () => {
  return {
    isElectron: true,
    platform: process.platform,
    cacheDir: userCachePath,
    version: app.getVersion(),
    isMaximized: mainWindow ? mainWindow.isMaximized() : false,
  };
});

ipcMain.handle('desktop:open-cache-folder', () => {
  shell.openPath(userCachePath);
  return { success: true };
});

ipcMain.handle('desktop:open-folder', (_, targetPath) => {
  if (typeof targetPath === 'string' && targetPath.trim()) {
    shell.openPath(targetPath.trim());
    return { success: true };
  }
  return { success: false };
});

ipcMain.handle('desktop:select-folder', async () => {
  if (!mainWindow) return { canceled: true, folderPath: null };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select Destination Folder for High-Res Images',
    properties: ['openDirectory', 'createDirectory'],
  });
  if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
    return { canceled: true, folderPath: null };
  }
  return { canceled: false, folderPath: result.filePaths[0] };
});

ipcMain.handle('window:minimize', () => {
  if (mainWindow) mainWindow.minimize();
  return { success: true };
});

ipcMain.handle('window:maximize', () => {
  if (!mainWindow) return { isMaximized: false };
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow.maximize();
  }
  return { isMaximized: mainWindow.isMaximized() };
});

ipcMain.handle('window:close', () => {
  if (mainWindow) mainWindow.close();
  return { success: true };
});

ipcMain.handle('window:boss-hide', () => {
  if (mainWindow) mainWindow.hide();
  return { success: true };
});

app.whenReady().then(createDesktopWindow);

app.on('window-all-closed', () => {
  globalShortcut.unregisterAll();
  if (serverProcess) {
    try {
      serverProcess.kill();
    } catch {}
  }
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  globalShortcut.unregisterAll();
  if (serverProcess) {
    try {
      serverProcess.kill();
    } catch {}
  }
});
