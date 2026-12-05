const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("runelayTray", {
  snapshot: () => ipcRenderer.invoke("tray:snapshot"),
  open: (target, slug) => ipcRenderer.invoke("tray:open", target, slug),
  search: (query) => ipcRenderer.invoke("tray:search", query),
  cancelSearch: () => ipcRenderer.invoke("tray:cancel-search"),
  capture: (text) => ipcRenderer.invoke("tray:capture", text),
  copyEndpoint: () => ipcRenderer.invoke("tray:copy-endpoint"),
  quit: () => ipcRenderer.invoke("tray:quit"),
  hide: () => ipcRenderer.invoke("tray:hide"),
  resize: (height) => ipcRenderer.invoke("tray:resize", height),
  onShown: (listener) => ipcRenderer.on("tray:shown", (_event, payload) => listener(payload)),
  onHidden: (listener) => ipcRenderer.on("tray:hidden", () => listener()),
});
