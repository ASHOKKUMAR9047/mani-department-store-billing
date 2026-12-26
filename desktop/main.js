const { app, BrowserWindow, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const net = require('net');
const http = require('http');
const { spawn, execSync } = require('child_process');

let mainWindow = null;
let backendProcess = null;
let isQuitting = false;

// Ensure single instance of ShopSmart desktop + backend
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

function getLogFilePath() {
  const logDir = path.join(app.getPath('userData'), 'logs');
  fs.mkdirSync(logDir, { recursive: true });
  return path.join(logDir, 'backend.log');
}

function appendLog(message) {
  try {
    const line = `[${new Date().toISOString()}] ${message}\n`;
    fs.appendFileSync(getLogFilePath(), line, 'utf8');
  } catch {
    // Ignore log write failures
  }
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

function resolveBackendExecutable() {
  const exeName = process.platform === 'win32' ? 'ShopSmart.Api.exe' : 'ShopSmart.Api';
  const candidates = app.isPackaged
    ? [path.join(process.resourcesPath, 'backend', exeName)]
    : [
        path.join(__dirname, 'backend-bin', exeName),
        path.join(__dirname, '..', 'backend', 'src', 'ShopSmart.Api', 'bin', 'Release', 'net9.0', exeName),
      ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function resolveFrontendIndex() {
  const packaged = path.join(__dirname, 'frontend-dist', 'index.html');
  if (fs.existsSync(packaged)) return packaged;
  return path.join(__dirname, '..', 'frontend', 'dist', 'index.html');
}

function waitForBackendReady(port, timeoutMs = 25000) {
  const startTime = Date.now();
  return new Promise((resolve, reject) => {
    const check = () => {
      if (!backendProcess || backendProcess.exitCode !== null) {
        return reject(new Error(`Backend process exited early with code ${backendProcess?.exitCode}.`));
      }

      const req = http.get(`http://127.0.0.1:${port}/api/auth/login`, () => {
        // Any HTTP response (even 405 Method Not Allowed) means Kestrel is listening
        req.destroy();
        resolve();
      });

      req.on('error', () => {
        req.destroy();
        if (Date.now() - startTime > timeoutMs) {
          reject(new Error(`Backend did not respond on port ${port} within ${timeoutMs / 1000}s.`));
        } else {
          setTimeout(check, 250);
        }
      });
    };
    check();
  });
}

async function startBackend(port) {
  const exePath = resolveBackendExecutable();
  if (!exePath) {
    throw new Error('Offline backend executable (ShopSmart.Api) was not found.');
  }

  const backendDir = path.dirname(exePath);
  const dataDir = path.join(app.getPath('userData'), 'Data');
  const backupDir = path.join(app.getPath('userData'), 'Backups');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.mkdirSync(backupDir, { recursive: true });
  const sqlitePath = path.join(dataDir, 'shopsmart.db');

  appendLog(`Starting backend: ${exePath} on 127.0.0.1:${port} (DB: ${sqlitePath})`);

  backendProcess = spawn(exePath, [], {
    cwd: backendDir,
    windowsHide: true,
    env: {
      ...process.env,
      ASPNETCORE_ENVIRONMENT: 'Production',
      ASPNETCORE_URLS: `http://127.0.0.1:${port}`,
      ConnectionStrings__DefaultConnection: '',
      Database__SqlitePath: sqlitePath,
      Database__BackupDir: backupDir,
      Logging__LogLevel__Default: 'Warning',
    },
  });

  backendProcess.stdout.on('data', (data) => appendLog(`[STDOUT] ${data.toString().trim()}`));
  backendProcess.stderr.on('data', (data) => appendLog(`[STDERR] ${data.toString().trim()}`));

  backendProcess.on('exit', (code) => {
    appendLog(`Backend exited with code ${code}`);
    if (!isQuitting && mainWindow) {
      dialog.showErrorBox(
        'ShopSmart Backend Stopped',
        `The local billing server stopped unexpectedly (exit code ${code}). Please restart ShopSmart.`
      );
      app.quit();
    }
  });

  await waitForBackendReady(port);
  appendLog(`Backend ready on http://127.0.0.1:${port}`);
}

function stopBackend() {
  if (!backendProcess || backendProcess.exitCode !== null) return;
  try {
    if (process.platform === 'win32') {
      execSync(`taskkill /pid ${backendProcess.pid} /T /F`, { stdio: 'ignore' });
    } else {
      backendProcess.kill('SIGTERM');
    }
  } catch {
    try {
      backendProcess.kill('SIGKILL');
    } catch {
      // Ignore
    }
  }
  backendProcess = null;
}

function createWindow(port) {
  const iconPath = path.join(__dirname, 'assets', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 840,
    minWidth: 1024,
    minHeight: 700,
    title: 'ShopSmart — Billing & Inventory',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      additionalArguments: [`--api-base-url=http://127.0.0.1:${port}/api`],
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.loadFile(resolveFrontendIndex());

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  if (!gotTheLock) return;

  try {
    const port = await getFreePort();
    await startBackend(port);
    createWindow(port);
  } catch (err) {
    appendLog(`Startup failed: ${err.message}`);
    dialog.showErrorBox(
      'ShopSmart Startup Error',
      `Failed to start the offline billing engine.\n\n${err.message}\n\nLogs: ${getLogFilePath()}`
    );
    stopBackend();
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
  stopBackend();
});

app.on('window-all-closed', () => {
  isQuitting = true;
  stopBackend();
  app.quit();
});
