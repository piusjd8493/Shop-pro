// ShopPro for Windows (and Mac/Linux): opens the same app as the website, from files on the computer.
const { app, BrowserWindow, shell, Menu, session } = require("electron");
const path = require("path");
// the same program opens the shop app, or the developer's admin app when built with tanzaPage = admin.html
let PKG = {}; try { PKG = require("../package.json"); } catch (e) {}
const PAGE = PKG.tanzaPage || "index.html";
const TITLE = PKG.tanzaTitle || "Tanza";

if (!app.requestSingleInstanceLock()) { app.quit(); }

let win = null;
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
    webPreferences: { contextIsolation: true, sandbox: true, spellcheck: false }
  });
  Menu.setApplicationMenu(null);
  win.loadFile(path.join(__dirname, "..", "www", PAGE));

  // Links to other sites (WhatsApp, maps) open in the normal browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) { shell.openExternal(url); return { action: "deny" }; }
    return { action: "allow" }; // receipts and reports open in a print window
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (/^https?:/i.test(url)) { e.preventDefault(); shell.openExternal(url); }
  });
}

app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  // the camera is used to scan barcodes and take product photos
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) => cb(["media", "geolocation", "clipboard-sanitized-write", "clipboard-read"].includes(perm)));
  createWindow();
  app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on("window-all-closed", () => { if (process.platform !== "darwin") app.quit(); });
