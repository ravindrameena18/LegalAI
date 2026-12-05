const { app, BrowserWindow } = require("electron");
const { siteUrl } = require("./site.json");

const site = new URL(siteUrl);
if (site.protocol !== "https:") throw new Error("LegalAI requires an HTTPS URL.");

app.whenReady().then(async () => {
  const window = new BrowserWindow({
    width: 1200,
    height: 850,
    title: "LegalAI",
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true
    }
  });

  const allowNavigation = (event, url) => {
    const target = URL.parse(event.url ?? url);
    if (target?.origin !== site.origin) event.preventDefault();
  };
  window.webContents.on("will-navigate", allowNavigation);
  window.webContents.on("will-redirect", allowNavigation);
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  try {
    await window.loadURL(site.href);
  } catch (error) {
    if (window.isDestroyed() || error.code === "ERR_ABORTED") return;
    const message = `<title>LegalAI</title><h1>Could not connect to LegalAI</h1>
      <p>Check your internet connection and try again.</p><a href="${site.origin}">Try again</a>`;
    await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(message)}`);
  }
});

app.on("window-all-closed", () => app.quit());
