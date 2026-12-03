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
        sp(c).edit().putBoolean("autoUpdates", autoUpdates).putString("manifestUrl", manifestUrl == null ? "" : manifestUrl).apply();
    }

    static long lastUpdateCheck(Context c) {
        return sp(c).getLong("lastUpdateCheck", 0L);
    }

    static void setLastUpdateCheck(Context c, long when) {
        sp(c).edit().putLong("lastUpdateCheck", when).apply();
    }
}
