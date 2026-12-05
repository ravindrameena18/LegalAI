using System;
using System.Diagnostics;
using System.Windows.Forms;
using Microsoft.Web.WebView2.WinForms;

ApplicationConfiguration.Initialize();
using var window = new Form { Text = "LegalAI", Width = 1200, Height = 850 };
using var browser = new WebView2 { Dock = DockStyle.Fill };
window.Controls.Add(browser);
window.Shown += async (_, _) =>
{
    try
    {
        await browser.EnsureCoreWebView2Async();
        browser.Source = new Uri(ReleaseConfig.SiteUrl);
    }
    catch (Exception)
    {
        MessageBox.Show("LegalAI could not start WebView2. Opening the website in your browser.", "LegalAI");
        Process.Start(new ProcessStartInfo(ReleaseConfig.SiteUrl) { UseShellExecute = true });
        window.Close();
    }
};
Application.Run(window);
