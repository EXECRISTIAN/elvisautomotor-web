package com.elvisautomotores.totem;

import android.content.Context;
import android.content.res.AssetManager;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.Charset;
import java.util.Locale;

/**
 * Servidor chiquito dentro de la app, en el puerto 8787 de la red Wi-Fi del local.
 * - "/" entrega el tótem (así una Smart TV o una compu lo abren con el navegador en http://ip:8787).
 * - "/api/state" devuelve los turnos y la configuración del equipo Principal.
 * - "/api/visits" y "/api/settings" reciben los cambios de los demás equipos.
 * Se guarda en un archivo de la app, así no se pierde nada si se apaga.
 */
public class LanServer {
    public static final int PORT = 8787;
    private static final Charset UTF8 = Charset.forName("UTF-8");

    private final Context ctx;
    private final File store;
    private ServerSocket socket;
    private long rev = 0;
    private JSONArray visits = new JSONArray();
    private String settings = null;

    public LanServer(Context ctx) {
        this.ctx = ctx.getApplicationContext();
        this.store = new File(this.ctx.getFilesDir(), "elvis-state.json");
        load();
    }

    public void start() {
        if (socket != null) return;
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    socket = new ServerSocket(PORT, 50, InetAddress.getByName("0.0.0.0"));
                    while (!socket.isClosed()) {
                        final Socket client = socket.accept();
                        new Thread(new Runnable() { @Override public void run() { handle(client); } }).start();
                    }
                } catch (IOException ignored) { socket = null; }
            }
        }, "elvis-lan").start();
    }

    private void handle(Socket client) {
        try {
            client.setSoTimeout(15000);
            InputStream in = new BufferedInputStream(client.getInputStream());
            String requestLine = readLine(in);
            if (requestLine == null) { client.close(); return; }
            String[] parts = requestLine.split(" ");
            String method = parts[0];
            String target = parts.length > 1 ? parts[1] : "/";
            int length = 0;
            String line;
            while ((line = readLine(in)) != null && !line.isEmpty()) {
                int c = line.indexOf(':');
                if (c > 0 && line.substring(0, c).trim().toLowerCase(Locale.ROOT).equals("content-length")) {
                    length = Integer.parseInt(line.substring(c + 1).trim());
                }
            }
            byte[] body = new byte[length];
            int read = 0;
            while (read < length) { int n = in.read(body, read, length - read); if (n < 0) break; read += n; }

            String path = target.contains("?") ? target.substring(0, target.indexOf('?')) : target;
            String query = target.contains("?") ? target.substring(target.indexOf('?') + 1) : "";
            OutputStream out = client.getOutputStream();

            if (method.equals("OPTIONS")) { send(out, 204, "text/plain", new byte[0]); }
            else if (path.equals("/") || path.equals("/index.html")) { send(out, 200, "text/html; charset=utf-8", asset("totem/index.html")); }
            else if (path.equals("/api/state")) { send(out, 200, "application/json", state().getBytes(UTF8)); }
            else if (path.equals("/api/visits") && method.equals("POST")) {
                mergeVisits(new JSONArray(new String(body, UTF8)), query.contains("replace=1"));
                send(out, 200, "application/json", state().getBytes(UTF8));
            } else if (path.equals("/api/settings") && method.equals("POST")) {
                Object v = new JSONArray("[" + new String(body, UTF8) + "]").get(0);
                synchronized (this) { settings = String.valueOf(v); rev++; save(); }
                send(out, 200, "application/json", state().getBytes(UTF8));
            } else { send(out, 404, "text/plain", "No encontrado".getBytes(UTF8)); }
            out.flush();
        } catch (Exception ignored) {
        } finally {
            try { client.close(); } catch (IOException ignored) {}
        }
    }

    /** Une los turnos por id: gana el cambio más nuevo (así dos equipos pueden tocar a la vez). */
    private synchronized void mergeVisits(JSONArray incoming, boolean replace) throws Exception {
        if (replace) { visits = incoming; rev++; save(); return; }
        JSONArray result = new JSONArray();
        java.util.LinkedHashMap<String, JSONObject> byId = new java.util.LinkedHashMap<>();
        for (int i = 0; i < visits.length(); i++) { JSONObject v = visits.getJSONObject(i); byId.put(v.optString("id"), v); }
        for (int i = 0; i < incoming.length(); i++) {
            JSONObject v = incoming.getJSONObject(i);
            JSONObject old = byId.get(v.optString("id"));
            if (old == null || v.optString("updatedAt", "").compareTo(old.optString("updatedAt", "")) >= 0) byId.put(v.optString("id"), v);
        }
        for (JSONObject v : byId.values()) result.put(v);
        visits = result;
        rev++;
        save();
    }

    private synchronized String state() throws Exception {
        JSONObject o = new JSONObject();
        o.put("rev", rev);
        o.put("visits", visits);
        o.put("settings", settings == null ? JSONObject.NULL : settings);
        return o.toString();
    }

    private void load() {
        try {
            if (!store.exists()) return;
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            FileInputStream f = new FileInputStream(store);
            byte[] buf = new byte[8192]; int n;
            while ((n = f.read(buf)) > 0) b.write(buf, 0, n);
            f.close();
            JSONObject o = new JSONObject(new String(b.toByteArray(), UTF8));
            rev = o.optLong("rev", 0);
            visits = o.optJSONArray("visits") != null ? o.getJSONArray("visits") : new JSONArray();
            settings = o.isNull("settings") ? null : o.optString("settings", null);
        } catch (Exception ignored) {}
    }

    private void save() {
        try {
            File tmp = new File(store.getPath() + ".tmp");
            FileOutputStream f = new FileOutputStream(tmp);
            f.write(state().getBytes(UTF8));
            f.close();
            if (!tmp.renameTo(store)) { store.delete(); tmp.renameTo(store); }
        } catch (Exception ignored) {}
    }

    private byte[] asset(String name) throws IOException {
        AssetManager am = ctx.getAssets();
        InputStream in = am.open(name);
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[16384]; int n;
        while ((n = in.read(buf)) > 0) b.write(buf, 0, n);
        in.close();
        return b.toByteArray();
    }

    private static void send(OutputStream out, int code, String type, byte[] body) throws IOException {
        String status = code == 200 ? "OK" : code == 204 ? "No Content" : "Not Found";
        String head = "HTTP/1.1 " + code + " " + status + "\r\n"
            + "Content-Type: " + type + "\r\n"
            + "Content-Length: " + body.length + "\r\n"
            + "Access-Control-Allow-Origin: *\r\n"
            + "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n"
            + "Access-Control-Allow-Headers: Content-Type\r\n"
            + "Access-Control-Allow-Private-Network: true\r\n"
            + "Cache-Control: no-store\r\n"
            + "Connection: close\r\n\r\n";
        out.write(head.getBytes(UTF8));
        out.write(body);
    }

    private static String readLine(InputStream in) throws IOException {
        StringBuilder sb = new StringBuilder();
        int c;
        while ((c = in.read()) != -1) {
            if (c == '\n') break;
            if (c != '\r') sb.append((char) c);
        }
        return c == -1 && sb.length() == 0 ? null : sb.toString();
    }
}
