const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronDesktop', {
  isElectron: true,
  getInfo: () => ipcRenderer.invoke('desktop:get-info'),
  openCacheFolder: () => ipcRenderer.invoke('desktop:open-cache-folder'),
  openFolder: (targetPath) => ipcRenderer.invoke('desktop:open-folder', targetPath),
  selectFolder: () => ipcRenderer.invoke('desktop:select-folder'),
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window:maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  bossHideWindow: () => ipcRenderer.invoke('window:boss-hide'),
});
