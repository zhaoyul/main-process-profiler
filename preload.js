const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  burnCPU: (ms) => ipcRenderer.invoke('cpu:burn', ms),
  profileCPU: (ms, title) => ipcRenderer.invoke('profile:cpu', ms, title),
});

