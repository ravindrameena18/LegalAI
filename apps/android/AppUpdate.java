package com.legalai.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;
import android.view.WindowManager;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import javax.net.ssl.HttpsURLConnection;
import org.json.JSONObject;

final class AppUpdate {
    private static final String RELEASES = "https://github.com/ravindrameena18/LegalAI/releases/";
    private static final String FILE = "legalai-update.apk";
    static final int INSTALL_PERMISSION = 2;
    static final String OPEN_UPDATE = "com.legalai.app.OPEN_UPDATE";
    static final Uri UPDATE_URI = Uri.parse("content://com.legalai.app.update/" + FILE);

    static File apk(android.content.Context context) {
        return new File(context.getCacheDir(), FILE);
    }

    static void check(Activity activity) {
        new Thread(() -> {
            try {
                JSONObject release = readRelease();
                int installed = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionCode;
                if (release.getInt("versionCode") <= installed) return;
                String tag = release.getString("tag");
                String checksum = release.getString("sha256");
                if (!tag.matches("apps-(build-[0-9]+|v[0-9][A-Za-z0-9._-]*)") || !checksum.matches("[0-9a-f]{64}")) return;
                download(activity, tag, checksum);
                activity.runOnUiThread(() -> {
                    notifyUpdate(activity);
                    offerInstall(activity);
                });
            } catch (Exception e) {
                Log.w("LegalAI", "Update check failed", e);
            }
        }, "LegalAI update").start();
    }

    private static HttpsURLConnection connect(String url) throws Exception {
        HttpsURLConnection connection = (HttpsURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(10000);
        connection.setReadTimeout(15000);
        return connection;
    }

    private static JSONObject readRelease() throws Exception {
        HttpsURLConnection connection = connect(RELEASES + "latest/download/android-update.json");
        try (InputStream input = connection.getInputStream()) {
            ByteArrayOutputStream data = new ByteArrayOutputStream();
            byte[] buffer = new byte[1024];
            int count;
            while ((count = input.read(buffer)) != -1) {
                if (data.size() + count > 8192) throw new java.io.IOException("Invalid update metadata");
                data.write(buffer, 0, count);
            }
            return new JSONObject(new String(data.toByteArray(), StandardCharsets.UTF_8));
        } finally {
            connection.disconnect();
        }
    }

    private static synchronized void download(Activity activity, String tag, String checksum) throws Exception {
        File temporary = File.createTempFile("legalai-update-", ".tmp", activity.getCacheDir());
        HttpsURLConnection connection = connect(RELEASES + "download/" + tag + "/LegalAI.apk");
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            try (InputStream input = connection.getInputStream(); FileOutputStream output = new FileOutputStream(temporary)) {
                byte[] buffer = new byte[8192];
                int total = 0;
                int count;
                while ((count = input.read(buffer)) != -1) {
                    total += count;
                    if (total > 50 * 1024 * 1024) throw new java.io.IOException("Update is too large");
                    digest.update(buffer, 0, count);
                    output.write(buffer, 0, count);
                }
            }
            StringBuilder actual = new StringBuilder();
            for (byte value : digest.digest()) actual.append(String.format(java.util.Locale.ROOT, "%02x", value & 255));
            if (!checksum.equals(actual.toString()) || !temporary.renameTo(apk(activity))) {
                throw new java.io.IOException("Could not verify or save the update");
            }
        } finally {
            connection.disconnect();
            temporary.delete();
        }
    }

    private static void notifyUpdate(Activity activity) {
        NotificationManager manager = activity.getSystemService(NotificationManager.class);
        if (manager == null || (Build.VERSION.SDK_INT >= 24 && !manager.areNotificationsEnabled())) return;
        String channelId = "legalai_updates";
        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(new NotificationChannel(
                channelId, "App updates", NotificationManager.IMPORTANCE_DEFAULT));
            builder = new Notification.Builder(activity, channelId);
        } else {
            builder = new Notification.Builder(activity);
        }
        PendingIntent openApp = PendingIntent.getActivity(activity, 0,
            new Intent(activity, MainActivity.class)
                .setAction(OPEN_UPDATE)
                .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP),
            PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        manager.notify(1, builder.setSmallIcon(android.R.drawable.stat_sys_download_done)
            .setContentTitle("LegalAI update ready")
            .setContentText("Open LegalAI to install the update.")
            .setContentIntent(openApp).setAutoCancel(true).build());
    }

    // Dialogs have their own windows and need protection before the first frame.
    private static void showSecureDialog(AlertDialog.Builder builder) {
        AlertDialog dialog = builder.create();
        dialog.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        dialog.show();
    }

    static void offerInstall(Activity activity) {
        if (activity.isFinishing() || activity.isDestroyed()) return;
        showSecureDialog(new AlertDialog.Builder(activity).setTitle("LegalAI update ready")
            .setMessage("Install the latest version, or continue using this version.")
            .setNegativeButton("Later", null)
            .setPositiveButton("Install", (dialog, which) -> install(activity)));
    }

    static void install(Activity activity) {
        if (Build.VERSION.SDK_INT >= 26 && !activity.getPackageManager().canRequestPackageInstalls()) {
            showSecureDialog(new AlertDialog.Builder(activity).setTitle("Allow LegalAI updates")
                .setMessage("Allow installs from LegalAI in Android settings to continue.")
                .setNegativeButton("Later", null)
                .setPositiveButton("Settings", (dialog, which) -> activity.startActivityForResult(
                    new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + activity.getPackageName())),
                    INSTALL_PERMISSION)));
            return;
        }
        activity.startActivity(new Intent(Intent.ACTION_VIEW)
            .setDataAndType(UPDATE_URI, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
    }
}
