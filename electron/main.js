// ShopPro for Windows (and Mac/Linux): opens the same app as the website, from files on the computer.
const { app, BrowserWindow, shell, Menu, session, Tray, ipcMain, nativeImage } = require("electron");
const path = require("path");
// the same program opens the shop app, or the developer's admin app when built with tanzaPage = admin.html
let PKG = {}; try { PKG = require("../package.json"); } catch (e) {}
const PAGE = PKG.tanzaPage || "index.html";
const TITLE = PKG.tanzaTitle || "Tanza";

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null, tray = null, quitting = false, toldTray = false;
if (process.platform === "win32") app.setAppUserModelId(PKG.tanzaPage ? "com.tanza.admin" : "com.shoppro.app");
function showWin() { if (!win) return createWindow(); if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
// Closing the window keeps Tanza running next to the clock, so alerts for sales, chat and calls still come.
function makeTray() {
  if (tray) return;
  try {
    const img = nativeImage.createFromPath(path.join(__dirname, "..", "www", "icon-192.png")).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.setToolTip(TITLE);
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: "Open " + TITLE, click: showWin },
      { type: "separator" },
      { label: "Quit " + TITLE + " (no more alerts)", click: () => { quitting = true; app.quit(); } }
    ]));
    tray.on("click", showWin);
  } catch (e) {}
}
function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 360,
    minHeight: 560,
    title: TITLE,
    icon: path.join(__dirname, "..", "www", "icon-512.png"),
    backgroundColor: "#0F2466",
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false, backgroundThrottling: false, preload: path.join(__dirname, "preload.js") }
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, "..", "www", PAGE));

  // Links to other sites (WhatsApp, maps) open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) { shell.openExternal(url); return { action: "deny" }; }
    return { action: "allow" }; // receipts and reports open in a print window
  });
  win.on("close", (e) => {
    if (quitting || !tray) return;
    e.preventDefault(); win.hide();
    if (!toldTray && tray.displayBalloon) { toldTray = true; try { tray.displayBalloon({ title: TITLE, content: TITLE + " is still running here so you get alerts. Right-click this icon to quit.", iconType: "info" }); } catch (err) {} }
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (/^https?:/i.test(url)) { e.preventDefault(); shell.openExternal(url); }
  });
}

app.on("second-instance", showWin);
ipcMain.on("tanza-show", showWin);
// see-through window over the desktop (Windows 11 acrylic), turned on from the app's Display settings
ipcMain.on("tanza-glass", (e, on) => {
  if (!win) return;
  try { win.setBackgroundColor(on ? "#00000000" : "#0F2466"); } catch (err) {}
  try { if (win.setBackgroundMaterial) win.setBackgroundMaterial(on ? "acrylic" : "none"); } catch (err) {}
});
app.on("before-quit", () => { quitting = true; });
app.whenReady().then(() => {
  // the camera is used to scan barcodes and take product photos
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(["media", "geolocation", "clipboard-sanitized-write", "clipboard-read", "notifications"].includes(perm)));
  createWindow();
  makeTray();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
