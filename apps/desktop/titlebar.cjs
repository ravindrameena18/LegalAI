const { ipcRenderer } = require("electron");

ipcRenderer.on("titlebar-theme", (_, theme) => {
  document.documentElement.dataset.theme = theme;
});

ipcRenderer.on("titlebar-update", (_, { state, label }) => {
  const status = document.querySelector("#update-status");
  const action = document.querySelector("#update-action");
  const actionable = state === "ready" || state === "error";
  status.textContent = label;
  status.hidden = !label || actionable;
  action.hidden = !actionable;
  action.textContent = actionable ? label : "";
});

window.addEventListener("DOMContentLoaded", () => {
  document.querySelector("#update-action").addEventListener("click", () => {
    ipcRenderer.send("restart-for-update");
  });
  for (const button of document.querySelectorAll("nav button")) {
    button.addEventListener("click", () => {
      ipcRenderer.send("titlebar-menu", button.textContent, Math.round(button.getBoundingClientRect().left));
    });
  }
});
