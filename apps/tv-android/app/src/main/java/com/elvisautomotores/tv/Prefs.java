package com.elvisautomotores.tv;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONObject;

/** Lo que guarda el asistente (servidor, token, orientación…) y las preferencias de actualización. */
final class Prefs {
    private static final String FILE = "elvis-tv";

    private Prefs() {}

    private static SharedPreferences sp(Context c) {
        return c.getSharedPreferences(FILE, Context.MODE_PRIVATE);
    }

    /** JSON del asistente, tal cual lo guarda setup.js. */
    static String setupJson(Context c) {
        return sp(c).getString("setup", "{}");
    }

    static void setSetupJson(Context c, String json) {
        sp(c).edit().putString("setup", json == null ? "{}" : json).apply();
    }

    static JSONObject setup(Context c) {
        try { return new JSONObject(setupJson(c)); } catch (Exception e) { return new JSONObject(); }
    }

    static String displayUrl(Context c) {
        return sp(c).getString("displayUrl", "");
    }

    static void setDisplayUrl(Context c, String url) {
        sp(c).edit().putString("displayUrl", url == null ? "" : url).apply();
    }

    static boolean autoUpdates(Context c) {
        return sp(c).getBoolean("autoUpdates", true);
    }

    static String manifestUrl(Context c) {
        return sp(c).getString("manifestUrl", "");
    }

    static void setUpdatePrefs(Context c, boolean autoUpdates, String manifestUrl) {
        UpdatePolicy p = policy(c);
        p.auto = autoUpdates;
        sp(c).edit().putBoolean("autoUpdates", autoUpdates).putString("updatePolicy", p.toJson().toString())
            .putString("manifestUrl", manifestUrl == null ? "" : manifestUrl).apply();
    }

    /** Política de actualización (la manda el sistema por pantalla; el asistente cambia "auto"). */
    static UpdatePolicy policy(Context c) {
        UpdatePolicy p = UpdatePolicy.fromJson(sp(c).getString("updatePolicy", "{}"));
        if (!sp(c).contains("updatePolicy")) p.auto = autoUpdates(c);
        return p;
    }

    static void setPolicyJson(Context c, String json) {
        UpdatePolicy p = UpdatePolicy.fromJson(json);
        sp(c).edit().putString("updatePolicy", p.toJson().toString()).putBoolean("autoUpdates", p.auto).apply();
    }

    /** Versión ya descargada y verificada, esperando su horario. */
    static int pendingCode(Context c) { return sp(c).getInt("pendingCode", 0); }
    static String pendingName(Context c) { return sp(c).getString("pendingName", ""); }
    static void setPending(Context c, int code, String name) {
        sp(c).edit().putInt("pendingCode", code).putString("pendingName", name == null ? "" : name).apply();
    }

    static long lastUpdateCheck(Context c) {
        return sp(c).getLong("lastUpdateCheck", 0L);
    }

    static void setLastUpdateCheck(Context c, long when) {
        sp(c).edit().putLong("lastUpdateCheck", when).apply();
    }
}
