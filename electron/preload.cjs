// Minimal, explicit bridge: the renderer can only ask to save files
// into a folder the user picks in a native dialog.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pixcaleDesktop', {
  saveToFolder: (files) => ipcRenderer.invoke('pixcale:save-to-folder', files),
});
