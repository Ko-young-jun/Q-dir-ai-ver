const { app, BrowserWindow, ipcMain, nativeImage, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const { spawn } = require('node:child_process');

const APP_DIR = path.resolve(__dirname, '..');
const UNPACKED_DIR = APP_DIR.includes('app.asar')
  ? APP_DIR.replace('app.asar', 'app.asar.unpacked')
  : APP_DIR;
const PORT = Number(process.env.QDIR_AI_PORT || 4747);
const URL = `http://127.0.0.1:${PORT}`;

let mainWindow = null;
let serverProc = null;
let dragIcon = null;

function checkServer() {
  return new Promise((resolve) => {
    const req = http.get(`${URL}/api/drives`, (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(600, () => { req.destroy(); resolve(false); });
  });
}

async function ensureServerRunning() {
  if (await checkServer()) return;
  const serverScript = path.join(UNPACKED_DIR, 'src', 'server.mjs');
  const dataDir = app.isPackaged ? path.join(app.getPath('userData'), 'data') : path.join(APP_DIR, 'data');
  fs.mkdirSync(dataDir, { recursive: true });

  // Always use Electron's built-in Node runtime so no external Node.js installation is required!
  serverProc = spawn(process.execPath, [serverScript], {
    cwd: UNPACKED_DIR,
    stdio: 'ignore',
    windowsHide: true,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
      QDIR_DATA_DIR: dataDir,
      QDIR_IS_PACKAGED: app.isPackaged ? '1' : '0',
      QDIR_EXEC_PATH: process.execPath
    }
  });

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 200));
    if (await checkServer()) return;
  }
}

function createWindow() {
  const iconFile = path.join(UNPACKED_DIR, 'electron', 'app-icon.ico');
  mainWindow = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 960,
    minHeight: 620,
    title: 'Q-Dir AI — Quad File Explorer',
    icon: fs.existsSync(iconFile) ? iconFile : undefined,
    autoHideMenuBar: true,
    backgroundColor: '#000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  mainWindow.loadURL(URL);

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(URL)) return { action: 'allow' };
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.on('ondragstart', (event, filePaths) => {
  if (!Array.isArray(filePaths) || filePaths.length === 0) return;
  const valid = filePaths.filter((p) => typeof p === 'string' && p.length > 0);
  if (!valid.length) return;
  const iconPath = path.join(UNPACKED_DIR, 'electron', 'drag-icon.png');
  if (!dragIcon || dragIcon.isEmpty()) {
    dragIcon = nativeImage.createFromPath(iconPath);
  }
  event.sender.startDrag({
    file: valid[0],
    files: valid,
    icon: dragIcon
  });
});

ipcMain.on('show-item-in-folder', (_event, targetPath) => {
  if (typeof targetPath === 'string' && targetPath.trim()) {
    shell.showItemInFolder(targetPath);
  }
});

app.whenReady().then(async () => {
  await ensureServerRunning();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (serverProc && !serverProc.killed) {
    try { serverProc.kill(); } catch {}
  }
  if (process.platform !== 'darwin') app.quit();
});
