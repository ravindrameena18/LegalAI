const { ipcRenderer } = require("electron");

window.addEventListener("DOMContentLoaded", () => {
  for (const button of document.querySelectorAll("nav button")) {
    button.addEventListener("click", () => {
      ipcRenderer.send("titlebar-menu", button.textContent, Math.round(button.getBoundingClientRect().left));
    });
  }
});
