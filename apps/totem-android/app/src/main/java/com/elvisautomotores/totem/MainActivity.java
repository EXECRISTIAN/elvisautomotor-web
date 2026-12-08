package com.elvisautomotores.totem;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.UiModeManager;
import android.content.Context;
import android.content.res.Configuration;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Elvis Tótem: el tótem, la Pantalla de turnos, Recepción y Configuraciones en celular, tablet,
 * Google TV o Smart TV con Android. Todo funciona sin internet; los equipos se conectan entre ellos
 * por la red Wi-Fi del local (ver LanServer y docs/elvis/totem-offline/sync.ts).
 */
public class MainActivity extends Activity {
    private static final String SERVICE_TYPE = "_elvistotem._tcp.";

    private WebView web;
    private LanServer server;
    private NsdManager nsd;
    private NsdManager.RegistrationListener registration;
    private NsdManager.DiscoveryListener discovery;
    private WifiManager.MulticastLock multicast;
    private final Map<String, String> found = Collections.synchronizedMap(new LinkedHashMap<String, String>());

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        nsd = (NsdManager) getSystemService(Context.NSD_SERVICE);

        // Cada equipo sirve el tótem desde su propio servidor local: así la página siempre tiene la misma
        // dirección (y no pierde lo guardado) y, si este equipo es el Principal, los demás lo ven en la red.
        server = new LanServer(this);
        server.start();

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); // la Pantalla de turnos suena sin tocar la tele
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        web.setBackgroundColor(0xFF070707);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        web.addJavascriptInterface(new Bridge(), "ElvisApp");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public void onReceivedError(WebView view, int code, String desc, String url) {
                // El servidor todavía no arrancó: se reintenta en un momento.
                view.postDelayed(new Runnable() { @Override public void run() { load(); } }, 600);
            }
        });
        setContentView(web);
        immersive();
        // En la tele arranca en la Pantalla de turnos; en celular y tablet, en el tótem.
        web.postDelayed(new Runnable() { @Override public void run() { load(); } }, 250);
        web.requestFocus();
    }

    private boolean isTv() {
        UiModeManager ui = (UiModeManager) getSystemService(UI_MODE_SERVICE);
        return ui != null && ui.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION;
    }

    private boolean loaded = false;
    private void load() {
        String hash = loaded ? "" : (isTv() ? "#pantalla" : "");
        loaded = true;
        web.loadUrl("http://127.0.0.1:" + LanServer.PORT + "/" + hash);
    }

    private void immersive() {
        if (Build.VERSION.SDK_INT >= 19) {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
        }
    }

    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) immersive();
    }

    /** Control remoto: "Atrás" vuelve un paso dentro del tótem (no cierra la app); "Menú" muestra el menú. */
    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        int k = e.getKeyCode();
        if (k == KeyEvent.KEYCODE_BACK) {
            if (e.getAction() == KeyEvent.ACTION_UP) {
                web.evaluateJavascript("window.__elvisBack ? window.__elvisBack() : false", new ValueCallback<String>() {
                    @Override public void onReceiveValue(String handled) { /* si no hizo nada, la app queda abierta (modo tótem) */ }
                });
            }
            return true;
        }
        if (k == KeyEvent.KEYCODE_MENU && e.getAction() == KeyEvent.ACTION_UP) {
            web.evaluateJavascript("window.dispatchEvent(new Event('elvis-reveal-menu'))", null);
            return true;
        }
        if (k == KeyEvent.KEYCODE_DPAD_CENTER || k == KeyEvent.KEYCODE_NUMPAD_ENTER || k == KeyEvent.KEYCODE_BUTTON_A) {
            // Algunos controles mandan "centro" en lugar de Enter: se convierte para que toque el botón elegido.
            KeyEvent enter = new KeyEvent(e.getDownTime(), e.getEventTime(), e.getAction(), KeyEvent.KEYCODE_ENTER, e.getRepeatCount(), e.getMetaState());
            return web.dispatchKeyEvent(enter);
        }
        return super.dispatchKeyEvent(e);
    }

    // ---------- Wi-Fi: anunciarse como Principal y encontrar a los demás ----------

    private void setHosting(boolean on) {
        if (on && registration == null) {
            NsdServiceInfo info = new NsdServiceInfo();
            info.setServiceName("Elvis " + Build.MODEL);
            info.setServiceType(SERVICE_TYPE);
            info.setPort(LanServer.PORT);
            registration = new NsdManager.RegistrationListener() {
                @Override public void onServiceRegistered(NsdServiceInfo i) {}
                @Override public void onRegistrationFailed(NsdServiceInfo i, int err) { registration = null; }
                @Override public void onServiceUnregistered(NsdServiceInfo i) {}
                @Override public void onUnregistrationFailed(NsdServiceInfo i, int err) {}
            };
            try { nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, registration); } catch (Exception ignored) { registration = null; }
        } else if (!on && registration != null) {
            try { nsd.unregisterService(registration); } catch (Exception ignored) {}
            registration = null;
        }
    }

    private void startDiscovery() {
        if (discovery != null) return;
        WifiManager wifi = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (wifi != null) { multicast = wifi.createMulticastLock("elvis"); multicast.setReferenceCounted(false); multicast.acquire(); }
        discovery = new NsdManager.DiscoveryListener() {
            @Override public void onDiscoveryStarted(String t) {}
            @Override public void onDiscoveryStopped(String t) {}
            @Override public void onStartDiscoveryFailed(String t, int e) { discovery = null; }
            @Override public void onStopDiscoveryFailed(String t, int e) {}
            @Override public void onServiceLost(NsdServiceInfo i) { found.remove(i.getServiceName()); }
            @Override public void onServiceFound(NsdServiceInfo i) {
                try {
                    nsd.resolveService(i, new NsdManager.ResolveListener() {
                        @Override public void onResolveFailed(NsdServiceInfo s, int e) {}
                        @Override public void onServiceResolved(NsdServiceInfo s) {
                            InetAddress h = s.getHost();
                            if (h instanceof Inet4Address && !h.getHostAddress().equals(localIp())) {
                                found.put(s.getServiceName(), h.getHostAddress() + ":" + s.getPort());
                            }
                        }
                    });
                } catch (Exception ignored) {}
            }
        };
        try { nsd.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, discovery); } catch (Exception ignored) { discovery = null; }
    }

    private static String localIp() {
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a instanceof Inet4Address && !a.isLoopbackAddress()) return a.getHostAddress();
                }
            }
        } catch (Exception ignored) {}
        return "";
    }

    @Override protected void onDestroy() {
        setHosting(false);
        if (discovery != null) { try { nsd.stopServiceDiscovery(discovery); } catch (Exception ignored) {} }
        if (multicast != null && multicast.isHeld()) multicast.release();
        super.onDestroy();
    }

    /** Lo que la página puede pedirle a la app (window.ElvisApp). */
    private class Bridge {
        @JavascriptInterface public String localIp() { return MainActivity.localIp(); }
        @JavascriptInterface public String deviceName() { return Build.MODEL; }
        @JavascriptInterface public boolean isTv() { return MainActivity.this.isTv(); }
        @JavascriptInterface public void setHosting(final boolean on) {
            runOnUiThread(new Runnable() { @Override public void run() { MainActivity.this.setHosting(on); } });
        }
        @JavascriptInterface public void startDiscovery() {
            runOnUiThread(new Runnable() { @Override public void run() { MainActivity.this.startDiscovery(); } });
        }
        @JavascriptInterface public String discovered() {
            JSONArray list = new JSONArray();
            synchronized (found) {
                for (Map.Entry<String, String> e : found.entrySet()) {
                    try { list.put(new JSONObject().put("name", e.getKey()).put("host", e.getValue())); } catch (Exception ignored) {}
                }
            }
            return list.toString();
        }
    }
}
