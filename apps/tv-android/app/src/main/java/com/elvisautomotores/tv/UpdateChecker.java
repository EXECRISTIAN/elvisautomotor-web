package com.elvisautomotores.tv;

import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.os.Build;
import android.util.Log;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;

/**
 * Busca versiones nuevas de la app en el punto de configuración, las descarga, verifica la huella
 * SHA-256 y las instala. Si la app es "propietaria del dispositivo" (modo kiosco) instala sin preguntar;
 * si no, Android muestra un cartel para confirmar con el control.
 */
final class UpdateChecker {
    interface Listener { void status(String text); }

    static final long EVERY_MS = 6L * 60 * 60 * 1000;
    private static volatile Listener listener;
    private static volatile boolean running;

    private UpdateChecker() {}

    static void setListener(Listener l) { listener = l; }

    static void report(String text) {
        Log.i("ElvisTV", text);
        Listener l = listener;
        if (l != null) l.status(text);
    }

    /** Manifiestos a consultar, en orden: el que se cargó en el TV, el que publica el sistema y el de fábrica. */
    private static String[] sources(Context c, String explicit) {
        String server = Prefs.setup(c).optString("server", "");
        return new String[] {
            explicit != null && explicit.length() > 0 ? explicit : Prefs.manifestUrl(c),
            server.length() > 0 ? server + "/api/tv/manifest" : "",
            BuildConfig.PROVISIONING_URL,
        };
    }

    static void checkInBackground(final Context context, final String explicitUrl, final boolean manual) {
        if (running) { if (manual) report("Ya se está buscando una actualización."); return; }
        if (!manual && (!Prefs.autoUpdates(context) || System.currentTimeMillis() - Prefs.lastUpdateCheck(context) < EVERY_MS)) return;
        running = true;
        new Thread(new Runnable() {
            @Override public void run() {
                try { check(context.getApplicationContext(), explicitUrl, manual); }
                catch (Exception e) { report("No se pudo buscar: " + e.getMessage()); }
                finally { running = false; }
            }
        }, "elvis-update").start();
    }

    private static void check(Context c, String explicitUrl, boolean manual) throws Exception {
        Prefs.setLastUpdateCheck(c, System.currentTimeMillis());
        JSONObject app = null;
        String lastError = "No hay punto de configuración cargado.";
        for (String url : sources(c, explicitUrl)) {
            if (url == null || url.length() == 0) continue;
            try {
                JSONObject manifest = new JSONObject(new String(get(url, 200 * 1024), "UTF-8"));
                if (manifest.has("updatesEnabled") && !manifest.optBoolean("updatesEnabled", true) && !manual) return;
                app = manifest.optJSONObject("app");
                if (app != null) break;
                lastError = "El punto de configuración no publica versiones de la app.";
            } catch (Exception e) {
                lastError = "No se pudo leer " + url + ": " + e.getMessage();
            }
        }
        if (app == null) { if (manual) report(lastError); return; }

        int code = app.optInt("versionCode", 0);
        PackageInfo me = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
        int current = me.versionCode;
        if (code <= current) { if (manual) report("La app está al día (versión " + me.versionName + ")."); return; }

        String apkUrl = app.optString("apkUrl", "");
        String sha = app.optString("sha256", "").toLowerCase(Locale.ROOT);
        if (!apkUrl.startsWith("https://") || sha.length() != 64) { report("La versión nueva no tiene dirección https o huella SHA-256: no se instala."); return; }

        report("Descargando la versión " + app.optString("versionName", String.valueOf(code)) + "…");
        File apk = new File(c.getCacheDir(), "update.apk");
        download(apkUrl, apk);
        if (!sha.equals(sha256(apk))) { apk.delete(); report("La descarga no coincide con la huella: no se instala."); return; }

        report("Instalando…");
        install(c, apk);
    }

    private static byte[] get(String url, int max) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(10000);
        conn.setRequestProperty("Accept", "application/json");
        try {
            if (conn.getResponseCode() != 200) throw new Exception("respondió " + conn.getResponseCode());
            InputStream in = conn.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                if (out.size() > max) throw new Exception("archivo demasiado grande");
            }
            return out.toByteArray();
        } finally {
            conn.disconnect();
        }
    }

    private static void download(String url, File dest) throws Exception {
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setConnectTimeout(10000);
        conn.setReadTimeout(30000);
        try {
            if (conn.getResponseCode() != 200) throw new Exception("la descarga respondió " + conn.getResponseCode());
            InputStream in = conn.getInputStream();
            OutputStream out = new FileOutputStream(dest);
            try {
                byte[] buf = new byte[65536];
                int n;
                long total = 0;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                    total += n;
                    if (total > 200L * 1024 * 1024) throw new Exception("APK demasiado grande");
                }
            } finally {
                out.close();
            }
        } finally {
            conn.disconnect();
        }
    }

    static String sha256(File file) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        InputStream in = new FileInputStream(file);
        try {
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
        } finally {
            in.close();
        }
        StringBuilder sb = new StringBuilder();
        for (byte b : md.digest()) sb.append(String.format(Locale.ROOT, "%02x", b));
        return sb.toString();
    }

    private static void install(Context c, File apk) throws Exception {
        PackageInstaller installer = c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(c.getPackageName());
        if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = installer.createSession(params);
        PackageInstaller.Session session = installer.openSession(id);
        try {
            OutputStream out = session.openWrite("elvis-tv.apk", 0, apk.length());
            InputStream in = new FileInputStream(apk);
            try {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                session.fsync(out);
            } finally {
                in.close();
                out.close();
            }
            Intent done = new Intent(c, InstallReceiver.class);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            PendingIntent pi = PendingIntent.getBroadcast(c, id, done, flags);
            session.commit(pi.getIntentSender());
        } finally {
            session.close();
        }
    }
}
