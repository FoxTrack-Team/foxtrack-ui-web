package com.foxtrack.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.util.Map;
import org.json.JSONObject;

public class FoxTrackBootReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (action == null) return;
        if (
            !Intent.ACTION_BOOT_COMPLETED.equals(action) &&
            !Intent.ACTION_MY_PACKAGE_REPLACED.equals(action) &&
            !"android.intent.action.QUICKBOOT_POWERON".equals(action)
        ) {
            return;
        }

        SharedPreferences prefs = context.getSharedPreferences(
            FoxTrackNotificationAlarmHelper.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        Map<String, ?> all = prefs.getAll();
        for (Object value : all.values()) {
            if (!(value instanceof String)) continue;
            try {
                JSONObject data = new JSONObject((String) value);
                FoxTrackNotificationAlarmHelper.scheduleFromJson(context, data);
            } catch (Exception ignored) {
                // Skip malformed entry
            }
        }
    }
}
