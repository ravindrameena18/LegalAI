const { ipcRenderer } = require("electron");

window.addEventListener("DOMContentLoaded", () => {
  const root = document.documentElement;
  const report = () => ipcRenderer.send("workspace-theme", root.dataset.theme);
  new MutationObserver(report).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme"]
  });
  report();
});
