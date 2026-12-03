package com.elvisautomotores.tv;

import org.json.JSONObject;

import java.util.Calendar;

/**
 * Cuándo se actualiza la app (igual que features/updates/policy.ts del sistema): si se actualiza sola,
 * cada cuántas horas busca y si instala apenas está lista o solo dentro de un horario (hora del TV).
 */
final class UpdatePolicy {
    boolean enabled = true;
    boolean auto = true;
    int everyHours = 6;
    String when = "window";
    String from = "04:00";
    String to = "06:00";

    static UpdatePolicy fromJson(String json) {
        UpdatePolicy p = new UpdatePolicy();
        try {
            JSONObject o = new JSONObject(json == null ? "{}" : json);
            p.enabled = o.optBoolean("enabled", true);
            p.auto = o.optBoolean("auto", true);
            p.everyHours = Math.max(1, Math.min(168, o.optInt("everyHours", 6)));
            p.when = "ready".equals(o.optString("when")) ? "ready" : "window";
            if (minutes(o.optString("from")) >= 0) p.from = o.optString("from");
            if (minutes(o.optString("to")) >= 0) p.to = o.optString("to");
        } catch (Exception ignored) { }
        return p;
    }

    JSONObject toJson() {
        JSONObject o = new JSONObject();
        try {
            o.put("enabled", enabled).put("auto", auto).put("everyHours", everyHours).put("when", when).put("from", from).put("to", to);
        } catch (Exception ignored) { }
        return o;
    }

    static int minutes(String hhmm) {
        if (hhmm == null || !hhmm.matches("([01]\\d|2[0-3]):[0-5]\\d")) return -1;
        return Integer.parseInt(hhmm.substring(0, 2)) * 60 + Integer.parseInt(hhmm.substring(3, 5));
    }

    boolean automatic() { return enabled && auto; }

    boolean checkDue(long lastCheck, long now) {
        return automatic() && now - lastCheck >= everyHours * 3600_000L;
    }

    boolean installAllowed(Calendar now) {
        if ("ready".equals(when)) return true;
        int a = minutes(from), b = minutes(to);
        if (a < 0 || b < 0 || a == b) return true;
        int t = now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE);
        return a < b ? (t >= a && t < b) : (t >= a || t < b);
    }

    String describe() {
        if (!automatic()) return "Actualización manual";
        String every = everyHours == 1 ? "cada hora" : everyHours == 24 ? "una vez por día" : "cada " + everyHours + " horas";
        return "Busca " + every + " · instala " + ("ready".equals(when) ? "apenas está lista" : "entre las " + from + " y las " + to);
    }
}
