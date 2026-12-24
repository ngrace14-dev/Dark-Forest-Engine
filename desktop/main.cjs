// Desktop shell for the built game. Installed copies update themselves from the published releases.
const { app, BrowserWindow, Menu } = require('electron');
const path = require('path');

function open() {
    const win = new BrowserWindow({ width: 1600, height: 900, backgroundColor: '#000000', title: 'Dark Forest',
        webPreferences: { contextIsolation: true, sandbox: true } });
    Menu.setApplicationMenu(null);
    win.webContents.on('before-input-event', (e, input) => {
        if (input.type === 'keyDown' && input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.loadFile(path.join(__dirname, 'game', 'index.html'));
}

app.whenReady().then(() => {
    open();
    if (app.isPackaged) {
        // downloads in the background and installs when the game is closed
        require('electron-updater').autoUpdater.checkForUpdatesAndNotify().catch((e) => console.error('update check:', e.message));
    }
});
app.on('window-all-closed', () => app.quit());
