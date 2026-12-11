// Lets the page bring the Tanza window back when an alert is clicked.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("tanzaPC", { show: () => ipcRenderer.send("tanza-show") });
