const { app, BrowserWindow, ipcMain, session, screen } = require('electron');
const path = require('path');

let win;
let floatWin = null;

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    frame: false,
    backgroundColor: '#0a0a0a',
    show: false,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      webSecurity: false,
    },
  });

  win.loadFile(path.join(__dirname, 'index.html'));

  win.once('ready-to-show', () => { win.show(); });
  win.on('closed', () => { win = null; });
}

app.whenReady().then(() => {
  // Grant microphone permission for voice recognition
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'media');
  });
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.on('win-close',    () => { if (win) win.close(); });
ipcMain.on('win-minimize', () => { if (win) win.minimize(); });
ipcMain.on('win-maximize', () => { if (win) { if (win.isMaximized()) win.unmaximize(); else win.maximize(); } });

// ── Always-on-top float timer window ──
ipcMain.on('create-float-window', () => {
  if (floatWin) { floatWin.focus(); return; }
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;
  floatWin = new BrowserWindow({
    width: 280,
    height: 96,
    x: width - 300,
    y: height - 120,
    frame: false,
    alwaysOnTop: true,
    resizable: false,
    skipTaskbar: true,
    transparent: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });
  floatWin.loadFile(path.join(__dirname, 'float.html'));
  floatWin.on('closed', () => {
    floatWin = null;
    if (win) win.webContents.send('float-closed');
  });
});

ipcMain.on('update-float-timer', (_, data) => {
  if (floatWin) floatWin.webContents.send('timer-tick', data);
});

ipcMain.on('destroy-float-window', () => {
  if (floatWin) { floatWin.destroy(); floatWin = null; }
});

ipcMain.on('float-action', (_, action) => {
  if (action === 'expand') {
    if (win) { win.show(); win.focus(); win.webContents.send('float-action', 'expand'); }
    if (floatWin) { floatWin.destroy(); floatWin = null; }
  } else {
    if (win) win.webContents.send('float-action', action);
  }
});
