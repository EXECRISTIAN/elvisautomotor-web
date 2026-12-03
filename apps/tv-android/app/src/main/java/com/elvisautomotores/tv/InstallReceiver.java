package com.elvisautomotores.tv;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.util.Log;

/** Resultado de instalar una versión nueva. Si Android pide confirmación, muestra el cartel del sistema. */
public class InstallReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) {
                confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                try { context.startActivity(confirm); } catch (Exception e) { Log.w("ElvisTV", "No se pudo pedir confirmación", e); }
            }
            UpdateChecker.report("Confirmá la instalación en el TV.");
        } else if (status == PackageInstaller.STATUS_SUCCESS) {
            UpdateChecker.report("Versión nueva instalada.");
        } else {
            UpdateChecker.report("No se pudo instalar: " + intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
        }
    }
}
