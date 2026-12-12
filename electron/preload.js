// The one bridge between Podium's page and the app: asking the computer for the camera and microphone.
// The page can read the permission state and ask for it, nothing else.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('podiumApp', {
  media: {
    status: () => ipcRenderer.invoke('podium:media-status'),
    ask: kinds => ipcRenderer.invoke('podium:media-ask', kinds),
  },
});
