const path = require("node:path");
const { setTimeout: delay } = require("node:timers/promises");
const { app, BrowserWindow, Menu, Notification, WebContentsView, ipcMain, shell } = require("electron");
const { autoUpdater } = require("electron-updater");
const { siteUrl } = require("./site.json");

const site = new URL(siteUrl);
if (site.protocol !== "https:") throw new Error("LegalAI requires an HTTPS URL.");
app.setAppUserModelId("com.legalai.desktop");

const authTitleBar = { color: "#18312e", symbolColor: "#f0f2eb" };
const titleBar = { ...authTitleBar, height: 44 };
const themeColors = new Map([
  ["light", { color: "#fcfcfd", symbolColor: "#182337" }],
  ["dark", { color: "#101115", symbolColor: "#e5edf9" }],
  ["dark-navy", { color: "#0e131e", symbolColor: "#e5edf9" }]
]);

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  const window = new BrowserWindow({
    width: 1200,
    height: 850,
    title: "LegalAI",
    icon: path.join(__dirname, "icon.png"),
    minWidth: 540,
    backgroundColor: titleBar.color,
    titleBarStyle: "hidden",
    titleBarOverlay: titleBar,
    webPreferences: {
      preload: path.join(__dirname, "titlebar.cjs"),
      sandbox: true
    }
  });
  const page = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, "workspace-theme.cjs"),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });
  window.contentView.addChildView(page);
  const resize = () => {
    const [width, height] = window.getContentSize();
    page.setBounds({ x: 0, y: titleBar.height, width, height: Math.max(0, height - titleBar.height) });
  };
  resize();
  window.on("resize", resize);

  const allowNavigation = (event, url) => {
    const target = URL.parse(event.url ?? url);
    if (target?.origin !== site.origin) event.preventDefault();
  };
  const contents = page.webContents;
  const syncTheme = (event, payload) => {
    if (event.sender !== contents || event.senderFrame !== contents.mainFrame) return;
    if (URL.parse(event.senderFrame.url)?.origin !== site.origin) return;
    const theme = typeof payload === "string" ? payload : payload?.theme;
    const authPage = typeof payload === "object" && payload !== null && payload.authPage === true;
    if (!themeColors.has(theme)) return;
    const colors = authPage ? authTitleBar : themeColors.get(theme);
    window.setTitleBarOverlay({ ...titleBar, ...colors });
    window.setBackgroundColor(colors.color);
    window.webContents.send("titlebar-theme", authPage ? "auth" : theme);
  };
  ipcMain.on("workspace-theme", syncTheme);
  contents.on("will-navigate", (event, url) => {
    allowNavigation(event, url);
    const target = event.url ?? url;
    if (target === "mailto:gyrorishabh@gmail.com" || target === "https://wa.me/917976793694") {
      shell.openExternal(target).catch(error => console.warn("LegalAI support link:", error.message));
    }
  });
  contents.on("will-redirect", allowNavigation);
  contents.setWindowOpenHandler(() => ({ action: "deny" }));

  const menus = new Map([
    ["File", Menu.buildFromTemplate([{ role: "close" }])],
    ["Edit", Menu.buildFromTemplate(["undo", "redo", "cut", "copy", "paste", "selectAll"]
      .map(role => ({ role })))],
    ["View", Menu.buildFromTemplate([
      { label: "Reload", click: () => contents.reload() },
      { label: "Zoom In", click: () => contents.setZoomLevel(contents.getZoomLevel() + 1) },
      { label: "Zoom Out", click: () => contents.setZoomLevel(contents.getZoomLevel() - 1) },
      { label: "Reset Zoom", click: () => contents.setZoomLevel(0) }
    ])],
    ["Window", Menu.buildFromTemplate([
      { role: "minimize" },
      { label: "Maximize / Restore", click: () => window.isMaximized() ? window.unmaximize() : window.maximize() }
    ])]
  ]);
  const openMenu = (event, label, x) => {
    if (event.sender !== window.webContents || !Number.isInteger(x)) return;
    contents.focus();
    menus.get(label)?.popup({ window, x, y: titleBar.height });
  };
  ipcMain.on("titlebar-menu", openMenu);
  let updateState = "idle";
  const restartForUpdate = (event) => {
    if (event.sender !== window.webContents) return;
    if (updateState === "ready") {
      updateState = "installing";
      window.webContents.send("titlebar-update", { state: updateState, label: "Installing update…" });
      autoUpdater.quitAndInstall(false, true);
    } else if (updateState === "error") {
      autoUpdater.checkForUpdates().catch(() => {});
    }
  };
  window.on("closed", () => {
    ipcMain.removeListener("workspace-theme", syncTheme);
    ipcMain.removeListener("titlebar-menu", openMenu);
    ipcMain.removeListener("restart-for-update", restartForUpdate);
    if (!contents.isDestroyed()) contents.close();
  });

  await window.loadFile(path.join(__dirname, "titlebar.html"));
  if (app.isPackaged) {
    autoUpdater.autoInstallOnAppQuit = true;
    const showUpdate = (state, label) => {
      updateState = state;
      if (!window.isDestroyed()) window.webContents.send("titlebar-update", { state, label });
    };
    autoUpdater.on("checking-for-update", () => showUpdate("checking", "Checking for updates…"));
    autoUpdater.on("update-available", () => showUpdate("downloading", "Downloading update…"));
    autoUpdater.on("download-progress", ({ percent }) => {
      if (Number.isFinite(percent)) showUpdate("downloading", `Downloading update ${Math.floor(percent)}%`);
    });
    autoUpdater.on("update-not-available", () => showUpdate("idle", ""));
    autoUpdater.on("error", error => {
      console.warn("LegalAI update:", error.message);
      showUpdate("error", "Update failed · Retry");
    });
    autoUpdater.on("update-downloaded", () => {
      showUpdate("ready", "Restart to update");
      if (Notification.isSupported()) {
        new Notification({
          title: "LegalAI update ready",
          body: "Restart LegalAI to install the update.",
          icon: path.join(__dirname, "icon.png")
        }).show();
      }
    });
    ipcMain.on("restart-for-update", restartForUpdate);
    autoUpdater.checkForUpdates().catch(() => {});
  }
  try {
    await contents.loadFile(path.join(__dirname, "startup.html"));
    const deadline = Date.now() + 65000;
    while (!window.isDestroyed() && Date.now() < deadline) {
      try {
        const response = await fetch(new URL("/workspace-ready.txt", site), { signal: AbortSignal.timeout(6000) });
        if (response.ok && (await response.text()).trim() === "legalai-workspace-ready") break;
      } catch {
        // A sleeping service or offline connection may recover on the next attempt.
      }
      await delay(2500);
    }
    if (window.isDestroyed()) return;
    await contents.loadURL(site.href);
  } catch (error) {
    if (window.isDestroyed() || error.code === "ERR_ABORTED") return;
    const message = `<title>LegalAI</title><h1>Could not connect to LegalAI</h1>
      <p>Check your internet connection and try again.</p><a href="${site.origin}">Try again</a>`;
    await contents.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(message)}`);
  }
});

app.on("window-all-closed", () => app.quit());
