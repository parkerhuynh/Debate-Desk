// The bridge between Podium's page and the app: asking the computer for the camera and microphone, and
// signing in to openCaselist on its website. The page can do these things, nothing else.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('podiumApp', {
  media: {
    status: () => ipcRenderer.invoke('podium:media-status'),
    ask: kinds => ipcRenderer.invoke('podium:media-ask', kinds),
  },
  // Sign in to openCaselist on its own website in a small window; answers the sign-in token, or null if closed.
  caselist: { signIn: () => ipcRenderer.invoke('podium:caselist-signin') },
});
