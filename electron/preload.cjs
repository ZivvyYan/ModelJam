const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('relayDesktop', {
  platform: process.platform,
  isDesktop: true,
  openExternal: (url) => ipcRenderer.invoke('relay:open-external', url),
  keyStatus: () => ipcRenderer.invoke('relay:key-status'),
  changeKey: (id, action, value) => ipcRenderer.invoke('relay:change-key', id, action, value),
  checkProvider: (id, access) => ipcRenderer.invoke('relay:check-provider', id, access),
  adapterHealth: (access) => ipcRenderer.invoke('relay:adapter-health',access),
  readQuota: (id, access, model) => ipcRenderer.invoke('relay:read-quota', id, access, model),
  discoverModels: (agentId, access) => ipcRenderer.invoke('relay:discover-models', agentId, access),
  runAgent: (payload) => ipcRenderer.invoke('relay:run-agent', payload),
  cancelRun: (runId) => ipcRenderer.invoke('relay:cancel-run', runId),
});
