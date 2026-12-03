package com.elvisautomotores.tv;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Al prender el TV (o después de actualizarse) abre la pantalla sola. */
public class BootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent == null ? null : intent.getAction();
        if (!Intent.ACTION_BOOT_COMPLETED.equals(action) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) return;
        Intent open = new Intent(context, MainActivity.class);
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        try {
            context.startActivity(open);
        } catch (Exception ignored) {
            // Android 10+ puede bloquear abrir pantallas desde el arranque si la app no es la de inicio.
        }
    }
}
