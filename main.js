const { app, BrowserWindow } = require('electron');
const path = require('path');

let mainWindow = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
      enableRemoteModule: true,
      webSecurity: false  // ВАЖНО: отключаем для локального сервера
    },
    icon: path.join(__dirname, 'icon.png'),
    title: 'Gavno'
  });

  // Убираем CSP который блокирует Socket.IO
  mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          "default-src * 'unsafe-inline' 'unsafe-eval'; script-src * 'unsafe-inline' 'unsafe-eval'; connect-src * ws: wss:; style-src * 'unsafe-inline';"
        ]
      }
    });
  });

  mainWindow.loadFile('index.html');

  // DevTools только в разработке
  if (!app.isPackaged) {
    mainWindow.webContents.openDevTools();
  }

  // Логи для отладки
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
    console.error('❌ Ошибка загрузки:', errorDescription);
  });

  mainWindow.webContents.on('console-message', (event, level, message, line, sourceId) => {
    console.log(`Console [${level}]: ${message}`);
  });

  console.log('✅ Окно создано');
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Логирование для отладки
app.on('ready', () => {
  console.log('📦 App Path:', app.getAppPath());
  console.log('📦 Is Packaged:', app.isPackaged);
});