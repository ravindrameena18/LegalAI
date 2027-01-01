package com.legalai.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import javax.net.ssl.HttpsURLConnection;

public final class MainActivity extends Activity {
    private static final int PICK_FILE = 1;
    private WebView browser;
    private ValueCallback<Uri[]> upload;
    private String barTheme;
    private String appTheme;
    private volatile boolean destroyed;

    private void openWorkspace() {
        browser.loadUrl("file:///android_asset/startup.html");
        new Thread(() -> {
            long deadline = android.os.SystemClock.elapsedRealtime() + 65000;
            while (!destroyed && android.os.SystemClock.elapsedRealtime() < deadline) {
                HttpsURLConnection connection = null;
                try {
                    URL ready = new URL(new URL(ReleaseConfig.SITE_URL), "/workspace-ready.txt");
                    connection = (HttpsURLConnection) ready.openConnection();
                    connection.setConnectTimeout(6000);
                    connection.setReadTimeout(6000);
                    try (BufferedReader reader = new BufferedReader(new InputStreamReader(
                            connection.getInputStream(), StandardCharsets.UTF_8))) {
                        char[] marker = new char[24];
                        int length = reader.read(marker, 0, marker.length);
                        if (length > 0 && "legalai-workspace-ready".equals(new String(marker, 0, length).trim())) break;
                    }
                } catch (java.io.IOException ignored) {
                    // Retry while the workspace is waking up.
                } finally {
                    if (connection != null) connection.disconnect();
                }
                android.os.SystemClock.sleep(2500);
            }
            runOnUiThread(() -> {
                if (!destroyed) browser.loadUrl(ReleaseConfig.SITE_URL + "/dashboard");
            });
        }, "LegalAI startup").start();
    }

    @Override protected void onDestroy() {
        destroyed = true;
        super.onDestroy();
    }
    private final Runnable refreshBars = new Runnable() {
        @Override public void run() {
            browser.evaluateJavascript(
                "document.documentElement.dataset.theme",
                value -> {
                    if ("\"light\"".equals(value)) applyAppTheme("light");
                    else if ("\"dark\"".equals(value)) applyAppTheme("dark");
                    else if ("\"dark-navy\"".equals(value)) applyAppTheme("dark-navy");
                }
            );
            browser.postDelayed(this, 750);
        }
    };

    private void applyAppTheme(String theme) {
        if (!theme.equals(appTheme)) {
            appTheme = theme;
            setTheme("light".equals(theme)
                ? R.style.LegalAITheme_Light
                : R.style.LegalAITheme_Dark);
            if (browser != null) {
                browser.setBackgroundColor("light".equals(theme) ? 0xfff8fafc
                    : "dark".equals(theme) ? 0xff090a0f : 0xff090d14);
            }
        }
        applySystemBars(theme);
    }

    private void applySystemBars(String theme) {
        if (theme.equals(barTheme)) return;
        barTheme = theme;
        Window window = getWindow();
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        boolean light = "light".equals(theme);
        int darkBackground = "dark".equals(theme) ? 0xff101115 : 0xff0e131e;
        window.setStatusBarColor(light ? 0xfffcfcfd : darkBackground);
        window.setNavigationBarColor(light && Build.VERSION.SDK_INT >= 26 ? 0xfffcfcfd : darkBackground);
        if (Build.VERSION.SDK_INT >= 28) window.setNavigationBarDividerColor(window.getNavigationBarColor());
        if (Build.VERSION.SDK_INT >= 29) {
            window.setStatusBarContrastEnforced(false);
            window.setNavigationBarContrastEnforced(false);
        }
        View decor = window.getDecorView();
        int flags = decor.getSystemUiVisibility()
            & ~(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        if (light) flags |= View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (light && Build.VERSION.SDK_INT >= 26) flags |= View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        decor.setSystemUiVisibility(flags);
    }

    @Override protected void onResume() {
        super.onResume();
        browser.post(refreshBars);
    }

    @Override protected void onPause() {
        browser.removeCallbacks(refreshBars);
        super.onPause();
    }

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        applyAppTheme("dark-navy");
        browser = new WebView(this);
        browser.setBackgroundColor(0xff0e131e);
        browser.getSettings().setJavaScriptEnabled(true);
        browser.getSettings().setDomStorageEnabled(true);
        browser.getSettings().setAllowFileAccess(false);
        browser.setWebViewClient(new WebViewClient());
        browser.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                                             FileChooserParams params) {
                if (upload != null) {
                    upload.onReceiveValue(null);
                    upload = null;
                }
                try {
                    startActivityForResult(params.createIntent(), PICK_FILE);
                    upload = callback;
                    return true;
                } catch (ActivityNotFoundException e) {
                    return false;
                }
            }
        });
        setContentView(browser);
        if (state == null || browser.restoreState(state) == null
                || "file:///android_asset/startup.html".equals(browser.getUrl())) {
            openWorkspace();
        }
        if (state == null) {
            if (Build.VERSION.SDK_INT >= 33
                    && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                        != android.content.pm.PackageManager.PERMISSION_GRANTED
                    && !getPreferences(MODE_PRIVATE).getBoolean("notification_permission_requested", false)) {
                getPreferences(MODE_PRIVATE).edit().putBoolean("notification_permission_requested", true).apply();
                requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 3);
            }
            AppUpdate.check(this);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (AppUpdate.OPEN_UPDATE.equals(intent.getAction()) && AppUpdate.apk(this).isFile()) {
            AppUpdate.offerInstall(this);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle state) {
        super.onSaveInstanceState(state);
        browser.saveState(state);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == AppUpdate.INSTALL_PERMISSION && android.os.Build.VERSION.SDK_INT >= 26
                && getPackageManager().canRequestPackageInstalls() && AppUpdate.apk(this).isFile()) {
            AppUpdate.install(this);
        }
        if (requestCode == PICK_FILE && upload != null) {
            ValueCallback<Uri[]> callback = upload;
            upload = null;
            callback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
        }
    }

    @Override
    public void onBackPressed() {
        if (browser.canGoBack()) {
            browser.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
