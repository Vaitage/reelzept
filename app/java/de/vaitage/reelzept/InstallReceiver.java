package de.vaitage.reelzept;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.widget.Toast;

public class InstallReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        int s = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        if (s == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent ask = (Intent) i.getParcelableExtra(Intent.EXTRA_INTENT);
            tell("ask", null);
            if (ask != null) c.startActivity(ask.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } else if (s == PackageInstaller.STATUS_FAILURE_ABORTED) {
            tell("declined", null);
        } else if (s != PackageInstaller.STATUS_SUCCESS) {
            tell("refused", i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
            Toast.makeText(c, "Update nicht installiert: " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE), Toast.LENGTH_LONG).show();
        }
    }

    private static void tell(String phase, String why) {
        try { MainActivity.tell(new org.json.JSONObject().put("phase", phase).put("why", why == null ? "" : why)); } catch (org.json.JSONException e) { /* nur Anzeige */ }
    }
}
