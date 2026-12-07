package com.saifalsaad.deadwall;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(name = "ApkUpdater")
public class ApkUpdaterPlugin extends Plugin {

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private volatile File pendingApk = null;

    @PluginMethod
    public void getVersion(PluginCall call) {
        try {
            PackageInfo info = getContext().getPackageManager()
                .getPackageInfo(getContext().getPackageName(), 0);
            JSObject ret = new JSObject();
            ret.put("versionCode", PackageInfoCompat.getLongVersionCode(info));
            ret.put("versionName", info.versionName != null ? info.versionName : "1.0.0");
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("Failed to read package version", e);
        }
    }

    @PluginMethod
    public void canInstallPackages(PluginCall call) {
        JSObject ret = new JSObject();
        boolean allowed = Build.VERSION.SDK_INT < Build.VERSION_CODES.O
            || getContext().getPackageManager().canRequestPackageInstalls();
        ret.put("allowed", allowed);
        call.resolve(ret);
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            Intent intent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName())
            );
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
        }
        call.resolve();
    }

    @PluginMethod
    public void installDownloaded(PluginCall call) {
        File apk = pendingApk != null ? pendingApk : new File(new File(getContext().getCacheDir(), "updates"), "deadwall-update.apk");
        if (!apk.exists()) {
            call.reject("No downloaded APK found");
            return;
        }
        launchInstaller(apk, call);
    }

    @PluginMethod
    public void fetchManifest(PluginCall call) {
        String urlStr = call.getString("url");
        if (urlStr == null || !urlStr.startsWith("https://")) {
            call.reject("Valid HTTPS manifest URL is required");
            return;
        }
        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                conn = openFollowingRedirects(urlStr, 5);
                int status = conn.getResponseCode();
                if (status == HttpURLConnection.HTTP_NOT_FOUND) {
                    JSObject ret = new JSObject();
                    ret.put("notFound", true);
                    call.resolve(ret);
                    return;
                }
                if (status < 200 || status >= 300) {
                    call.reject("Manifest check failed with HTTP " + status);
                    return;
                }
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                try (InputStream in = new BufferedInputStream(conn.getInputStream())) {
                    byte[] buf = new byte[4096];
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        bos.write(buf, 0, n);
                    }
                }
                JSObject ret = new JSObject();
                ret.put("notFound", false);
                ret.put("body", new String(bos.toByteArray(), StandardCharsets.UTF_8));
                call.resolve(ret);
            } catch (Exception e) {
                call.reject("Manifest check failed: " + e.getMessage(), e);
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String urlStr = call.getString("url");
        if (urlStr == null || !urlStr.startsWith("https://")) {
            call.reject("Valid HTTPS APK URL is required");
            return;
        }

        executor.execute(() -> {
            HttpURLConnection conn = null;
            try {
                File dir = new File(getContext().getCacheDir(), "updates");
                if (!dir.exists() && !dir.mkdirs()) {
                    call.reject("Cannot create cache directory");
                    return;
                }
                File outFile = new File(dir, "deadwall-update.apk");
                if (outFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    outFile.delete();
                }

                conn = openFollowingRedirects(urlStr, 5);
                int status = conn.getResponseCode();
                if (status < 200 || status >= 300) {
                    call.reject("Download failed with HTTP " + status);
                    return;
                }

                long total = conn.getContentLengthLong();
                long received = 0;
                int lastPct = -1;

                try (
                    InputStream in = new BufferedInputStream(conn.getInputStream());
                    FileOutputStream out = new FileOutputStream(outFile)
                ) {
                    byte[] buf = new byte[16384];
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        out.write(buf, 0, n);
                        received += n;
                        if (total > 0) {
                            int pct = (int) Math.min(100, (received * 100L) / total);
                            if (pct != lastPct) {
                                lastPct = pct;
                                JSObject prog = new JSObject();
                                prog.put("progress", pct);
                                prog.put("received", received);
                                prog.put("total", total);
                                notifyListeners("downloadProgress", prog);
                            }
                        }
                    }
                    out.flush();
                }

                pendingApk = outFile;
                launchInstaller(outFile, call);
            } catch (Exception e) {
                call.reject("Update download failed: " + e.getMessage(), e);
            } finally {
                if (conn != null) conn.disconnect();
            }
        });
    }

    private void launchInstaller(File apkFile, PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
            && !getContext().getPackageManager().canRequestPackageInstalls()) {
            JSObject ret = new JSObject();
            ret.put("status", "needs_permission");
            call.resolve(ret);
            return;
        }

        Uri contentUri = FileProvider.getUriForFile(
            getContext(),
            getContext().getPackageName() + ".fileprovider",
            apkFile
        );
        Intent install = new Intent(Intent.ACTION_VIEW);
        install.setDataAndType(contentUri, "application/vnd.android.package-archive");
        install.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION);
        getContext().startActivity(install);

        JSObject ret = new JSObject();
        ret.put("status", "installing");
        call.resolve(ret);
    }

    private HttpURLConnection openFollowingRedirects(String rawUrl, int maxHops) throws Exception {
        String current = rawUrl;
        for (int i = 0; i <= maxHops; i++) {
            HttpURLConnection conn = (HttpURLConnection) new URL(current).openConnection();
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(15000);
            conn.setReadTimeout(30000);
            conn.setRequestProperty("User-Agent", "DEADWALL-Android-Updater");
            int code = conn.getResponseCode();
            if (code == HttpURLConnection.HTTP_MOVED_TEMP
                || code == HttpURLConnection.HTTP_MOVED_PERM
                || code == HttpURLConnection.HTTP_SEE_OTHER
                || code == 307
                || code == 308) {
                String loc = conn.getHeaderField("Location");
                conn.disconnect();
                if (loc == null || !loc.startsWith("https://")) {
                    throw new IllegalStateException("Invalid redirect location");
                }
                current = loc;
                continue;
            }
            return conn;
        }
        throw new IllegalStateException("Too many redirects");
    }
}
