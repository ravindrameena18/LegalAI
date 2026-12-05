const { ipcRenderer } = require("electron");

ipcRenderer.on("titlebar-theme", (_, theme) => {
  document.documentElement.dataset.theme = theme;
});

window.addEventListener("DOMContentLoaded", () => {
  for (const button of document.querySelectorAll("nav button")) {
    button.addEventListener("click", () => {
      ipcRenderer.send("titlebar-menu", button.textContent, Math.round(button.getBoundingClientRect().left));
    });
  }
});
