const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("desktopAPI", {
  openExternal: (url) => ipcRenderer.invoke("open-external", url),
  copyText: (value) => ipcRenderer.invoke("copy-text", value),
  connectWifi: (wifi) => ipcRenderer.invoke("connect-wifi", wifi),
  generateQr: (value) => ipcRenderer.invoke("generate-qr", value),
});
