package com.elvisautomotores.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.ConnectivityManager;
import android.net.NetworkInfo;
import android.net.Uri;
import android.net.wifi.WifiInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

/**
 * Elvis TV: una pantalla completa con el asistente de configuración (incluido en la app) y, una vez
 * configurada, la pantalla de turnos o el tótem servidos por el sistema. Se maneja con el control
 * remoto, teclado o mouse; el teclado en pantalla lo dibuja la página (tv-kit.js).
 */
public class MainActivity extends Activity {
    private static final String SETUP = "file:///android_asset/tv-app/index.html";

    private WebView web;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private boolean wasOffline;
    private long menuDownAt;

    private final BroadcastReceiver netReceiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            boolean online = isOnline();
            if (online && wasOffline) {
                // Volvió la red: recargar para retomar la conexión con el sistema.
                ui.postDelayed(new Runnable() { @Override public void run() { if (web != null) web.reload(); } }, 2000);
            }
            wasOffline = !online;
            js("window.ElvisTvSetup && window.ElvisTvSetup.onNetwork && window.ElvisTvSetup.onNetwork()");
        }
    };

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);

        web = new WebView(this);
        web.setBackgroundColor(0xFF000000);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); // los avisos de "llamando" suenan solos
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        s.setAllowFileAccess(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        s.setUserAgentString(s.getUserAgentString() + " ElvisTV/" + BuildConfig.VERSION_NAME);
        web.addJavascriptInterface(new Bridge(), "ElvisAndroid");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new Client());
        setContentView(web);
        immersive();

        wasOffline = !isOnline();
        registerReceiver(netReceiver, new IntentFilter(ConnectivityManager.CONNECTIVITY_ACTION));

        UpdateChecker.setListener(new UpdateChecker.Listener() {
            @Override public void status(String text) {
                js("window.ElvisTvSetup && window.ElvisTvSetup.onUpdateStatus(" + JSONObject.quote(text) + ")");
            }
        });
        UpdateChecker.tick(this);
        scheduleUpdateChecks();

        String display = Prefs.displayUrl(this);
        web.loadUrl(display.length() > 0 ? display : SETUP);
    }

    private void scheduleUpdateChecks() {
        ui.postDelayed(new Runnable() {
            @Override public void run() {
                UpdateChecker.tick(MainActivity.this);
                ui.postDelayed(this, UpdateChecker.TICK_MS);
            }
        }, UpdateChecker.TICK_MS);
    }

    @Override protected void onResume() { super.onResume(); immersive(); if (web != null) web.onResume(); }
    @Override protected void onPause() { if (web != null) web.onPause(); super.onPause(); }

    @Override
    protected void onDestroy() {
        try { unregisterReceiver(netReceiver); } catch (Exception ignored) { }
        UpdateChecker.setListener(null);
        ui.removeCallbacksAndMessages(null);
        if (web != null) web.destroy();
        super.onDestroy();
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) { super.onWindowFocusChanged(hasFocus); if (hasFocus) immersive(); }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
            | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    // ------------------------------------------------------------ control remoto

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        int code = event.getKeyCode();
        if (code == KeyEvent.KEYCODE_MENU || code == KeyEvent.KEYCODE_SETTINGS || code == KeyEvent.KEYCODE_GUIDE) {
            if (event.getAction() == KeyEvent.ACTION_UP) openSetup("menu");
            return true;
        }
        if (code == KeyEvent.KEYCODE_BACK) {
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) menuDownAt = System.currentTimeMillis();
            if (event.getAction() == KeyEvent.ACTION_UP) {
                // Atrás largo (2 s) abre el menú: no todos los controles tienen tecla Menú.
                if (System.currentTimeMillis() - menuDownAt > 2000) openSetup("menu");
                else js("if (window.ElvisTvSetup) { window.ElvisTvSetup.back() } else { var t = document.activeElement || document.body; t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) }");
            }
            return true; // nunca cerrar la app con Atrás: es una pantalla fija
        }
        // Botones de colores / numéricos van tal cual a la página (escribir números con el control).
        return super.dispatchKeyEvent(event);
    }

    private void openSetup(final String mode) {
        ui.post(new Runnable() {
            @Override public void run() { web.loadUrl(SETUP + "#" + mode); }
        });
    }

    private void js(final String code) {
        ui.post(new Runnable() {
            @Override public void run() { if (web != null) web.evaluateJavascript(code, null); }
        });
    }

    // ------------------------------------------------------------ red

    private boolean isOnline() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        NetworkInfo n = cm == null ? null : cm.getActiveNetworkInfo();
        return n != null && n.isConnected();
    }

    private JSONObject network() {
        JSONObject o = new JSONObject();
        try {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkInfo n = cm == null ? null : cm.getActiveNetworkInfo();
            String type = n == null || !n.isConnected() ? "none" : n.getType() == ConnectivityManager.TYPE_WIFI ? "wifi" : n.getType() == ConnectivityManager.TYPE_ETHERNET ? "ethernet" : "other";
            o.put("type", type);
            o.put("ip", LanScanner.localIp());
            if ("wifi".equals(type)) {
                WifiManager wm = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
                WifiInfo info = wm == null ? null : wm.getConnectionInfo();
                String ssid = info == null ? "" : info.getSSID();
                if (ssid != null && !ssid.contains("unknown")) o.put("ssid", ssid.replace("\"", ""));
            }
        } catch (Exception ignored) { }
        return o;
    }

    /** Solo se navega dentro del asistente y del sistema configurado: nada de páginas de terceros con el puente. */
    private boolean allowed(Uri uri) {
        String url = uri.toString();
        if (url.startsWith("file:///android_asset/")) return true;
        String server = Prefs.setup(this).optString("server", "");
        if (server.length() == 0) return false;
        Uri s = Uri.parse(server);
        return s.getHost() != null && s.getHost().equalsIgnoreCase(uri.getHost()) && s.getPort() == uri.getPort();
    }

    private class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            return !allowed(request.getUrl());
        }

        @Override
        @SuppressWarnings("deprecation")
        public boolean shouldOverrideUrlLoading(WebView view, String url) {
            return !allowed(Uri.parse(url));
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (Build.VERSION.SDK_INT >= 21 && request.isForMainFrame() && !request.getUrl().toString().startsWith("file:")) {
                // El sistema no responde (corte de red o servidor reiniciando): reintentar solo.
                ui.postDelayed(new Runnable() { @Override public void run() { if (web != null) web.reload(); } }, 15000);
            }
        }
    }

    // ------------------------------------------------------------ puente con la página

    private class Bridge {
        @JavascriptInterface
        public String appInfo() {
            JSONObject o = new JSONObject();
            try {
                o.put("versionName", BuildConfig.VERSION_NAME);
                o.put("versionCode", BuildConfig.VERSION_CODE);
                o.put("model", (Build.MANUFACTURER + " " + Build.MODEL).trim());
                o.put("sdk", Build.VERSION.SDK_INT);
                o.put("defaultServer", BuildConfig.DEFAULT_SERVER);
                o.put("provisioningUrl", BuildConfig.PROVISIONING_URL);
            } catch (Exception ignored) { }
            return o.toString();
        }

        @JavascriptInterface public String getPrefs() { return Prefs.setupJson(MainActivity.this); }
        @JavascriptInterface public void setPrefs(String json) { Prefs.setSetupJson(MainActivity.this, json); }
        @JavascriptInterface public String networkInfo() { return network().toString(); }

        @JavascriptInterface
        public void startScan() {
            LanScanner.scan(new LanScanner.Callback() {
                @Override public void found(String json) { js("window.ElvisTvSetup.onScanResult(" + JSONObject.quote(json) + ")"); }
                @Override public void done() { js("window.ElvisTvSetup.onScanDone()"); }
            });
        }

        @JavascriptInterface
        public void openDisplay(final String url) {
            if (url == null || !(url.startsWith("http://") || url.startsWith("https://"))) return;
            Prefs.setDisplayUrl(MainActivity.this, url);
            ui.post(new Runnable() { @Override public void run() { web.loadUrl(url); } });
        }

        @JavascriptInterface public void openSetup(String mode) { MainActivity.this.openSetup("menu".equals(mode) ? "menu" : "setup"); }

        @JavascriptInterface
        public void openWifiSettings() {
            try { startActivity(new Intent(Settings.ACTION_WIFI_SETTINGS)); }
            catch (Exception e) { try { startActivity(new Intent(Settings.ACTION_SETTINGS)); } catch (Exception ignored) { } }
        }

        @JavascriptInterface
        public boolean canInstallApps() {
            return Build.VERSION.SDK_INT < 26 || getPackageManager().canRequestPackageInstalls();
        }

        @JavascriptInterface
        public void openInstallPermission() {
            if (Build.VERSION.SDK_INT < 26) return;
            try { startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName()))); }
            catch (Exception e) { try { startActivity(new Intent(Settings.ACTION_SECURITY_SETTINGS)); } catch (Exception ignored) { } }
        }

        @JavascriptInterface public void checkUpdates(String manifestUrl) { UpdateChecker.checkInBackground(MainActivity.this, manifestUrl, true); }

        /** Política que manda el sistema para esta pantalla (la pantalla web la pasa en cada consulta). */
        @JavascriptInterface public void setUpdatePolicy(String json) { Prefs.setPolicyJson(MainActivity.this, json); }

        @JavascriptInterface
        public String updateInfo() {
            try {
                UpdatePolicy p = Prefs.policy(MainActivity.this);
                JSONObject o = p.toJson();
                o.put("describe", p.describe());
                o.put("pendingCode", Prefs.pendingCode(MainActivity.this));
                o.put("pendingName", Prefs.pendingName(MainActivity.this));
                o.put("lastCheck", Prefs.lastUpdateCheck(MainActivity.this));
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }

        @JavascriptInterface
        public void installPendingNow() {
            new Thread(new Runnable() { @Override public void run() { UpdateChecker.maybeInstallPending(getApplicationContext(), true); } }, "elvis-update-now").start();
        }

        @JavascriptInterface
        public void setUpdatePrefs(String json) {
            try {
                JSONObject o = new JSONObject(json);
                Prefs.setUpdatePrefs(MainActivity.this, o.optBoolean("autoUpdates", true), o.optString("manifestUrl", ""));
            } catch (Exception ignored) { }
        }
    }
}
