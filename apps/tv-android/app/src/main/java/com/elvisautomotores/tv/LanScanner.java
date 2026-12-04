package com.elvisautomotores.tv;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Collections;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/** Busca el sistema de Elvis en la red local (/24): prueba /api/tv/hello en los puertos habituales. */
final class LanScanner {
    interface Callback {
        void found(String json);
        void done();
    }

    static final int[] PORTS = {3000, 80, 8080};

    private LanScanner() {}

    /** IPv4 del TV en Wi-Fi o cable (no la de loopback ni la de datos móviles). */
    static String localIp() {
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                String name = ni.getName();
                if (name.startsWith("rmnet") || name.startsWith("dummy") || name.startsWith("tun")) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a instanceof Inet4Address && !a.isLoopbackAddress()) return a.getHostAddress();
                }
            }
        } catch (Exception ignored) { }
        return "";
    }

    static void scan(final Callback cb) {
        new Thread(new Runnable() {
            @Override public void run() {
                String ip = localIp();
                if (ip.length() == 0) { cb.done(); return; }
                final String prefix = ip.substring(0, ip.lastIndexOf('.') + 1);
                ExecutorService pool = Executors.newFixedThreadPool(48);
                for (int i = 1; i < 255; i++) {
                    final String host = prefix + i;
                    pool.execute(new Runnable() {
                        @Override public void run() {
                            for (int port : PORTS) {
                                String json = probe(host, port);
                                if (json != null) { cb.found(json); return; }
                            }
                        }
                    });
                }
                pool.shutdown();
                try { pool.awaitTermination(35, TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
                pool.shutdownNow();
                cb.done();
            }
        }, "elvis-scan").start();
    }

    private static String probe(String host, int port) {
        Socket s = new Socket();
        try {
            s.connect(new InetSocketAddress(host, port), 350);
        } catch (Exception e) {
            return null;
        } finally {
            try { s.close(); } catch (Exception ignored) { }
        }
        String base = "http://" + host + (port == 80 ? "" : ":" + port);
        HttpURLConnection conn = null;
        try {
            conn = (HttpURLConnection) new URL(base + "/api/tv/hello").openConnection();
            conn.setConnectTimeout(1500);
            conn.setReadTimeout(2500);
            if (conn.getResponseCode() != 200) return null;
            InputStream in = conn.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0 && out.size() < 16384) out.write(buf, 0, n);
            JSONObject body = new JSONObject(out.toString("UTF-8"));
            if (!"elvis-automotores".equals(body.optString("app"))) return null;
            JSONObject found = new JSONObject();
            found.put("url", base);
            found.put("name", body.optString("name", "Elvis Automotores"));
            return found.toString();
        } catch (Exception e) {
            return null;
        } finally {
            if (conn != null) conn.disconnect();
        }
    }
}
