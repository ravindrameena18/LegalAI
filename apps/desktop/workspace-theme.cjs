const { ipcRenderer } = require("electron");

if (document.documentElement) document.documentElement.dataset.desktopApp = "true";

window.addEventListener("DOMContentLoaded", () => {
  const root = document.documentElement;
  root.dataset.desktopApp = "true";

  let lastReport = "";
  const report = () => {
    const theme = root.dataset.theme;
    if (!["light", "dark", "dark-navy"].includes(theme)) return;

    const authPage = document.querySelector(".auth-page") !== null ||
      /^\/(login|register)\/?$/.test(window.location.pathname);
    const signature = `${theme}:${authPage}`;
    if (signature === lastReport) return;
    lastReport = signature;
    ipcRenderer.send("workspace-theme", { theme, authPage });
  };

  new MutationObserver(report).observe(root, {
    attributes: true,
    attributeFilter: ["data-theme"]
  });
  const containsAuthPage = node => node?.nodeType === 1 &&
    (node.matches(".auth-page") || node.querySelector(".auth-page"));
  new MutationObserver(records => {
    if (records.some(record =>
      [...record.addedNodes, ...record.removedNodes].some(containsAuthPage)
    )) report();
  }).observe(document.body, { childList: true, subtree: true });
  report();
});
