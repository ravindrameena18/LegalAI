package com.legalai.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.webkit.WebViewClient;

public final class MainActivity extends Activity {
    private static final int PICK_FILE = 1;
    private WebView browser;
    private ValueCallback<Uri[]> upload;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        browser = new WebView(this);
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
        if (state == null || browser.restoreState(state) == null) {
            browser.loadUrl(ReleaseConfig.SITE_URL);
        }
        if (state == null) AppUpdate.check(this);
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
