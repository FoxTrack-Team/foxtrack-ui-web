package com.foxtrack.app;

import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.os.PowerManager;
import android.util.Base64;
import androidx.core.app.NotificationCompat;
import org.json.JSONObject;

public class FoxTrackNotificationReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        PowerManager powerManager = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        PowerManager.WakeLock wakeLock = powerManager != null
            ? powerManager.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "FoxTrack:ReminderWakeLock")
            : null;
        if (wakeLock != null) {
            wakeLock.acquire(5000L);
        }
        try {
            deliverNotification(context, intent);
        } finally {
            if (wakeLock != null && wakeLock.isHeld()) {
                wakeLock.release();
            }
        }
    }

    private void deliverNotification(Context context, Intent intent) {
        int id = intent.getIntExtra("id", 1);
        String title = intent.getStringExtra("title");
        String body = intent.getStringExtra("body");
        String channelId = intent.getStringExtra("channelId");
        String largeIconBase64 = intent.getStringExtra("largeIconBase64");
        boolean repeatDaily = intent.getBooleanExtra("repeatDaily", false);
        int hour = intent.getIntExtra("hour", 9);
        int minute = intent.getIntExtra("minute", 0);

        String resolvedChannelId = (channelId != null && !channelId.isEmpty())
            ? channelId
            : FoxTrackNotificationAlarmHelper.DEFAULT_CHANNEL_ID;
        FoxTrackNotificationAlarmHelper.ensureChannel(context, resolvedChannelId);

        Intent launchIntent = new Intent(context, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent contentIntent = PendingIntent.getActivity(
            context,
            id,
            launchIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(
            context,
            resolvedChannelId
        )
            .setSmallIcon(R.drawable.ic_stat_foxtrack)
            .setColor(Color.parseColor("#F97316"))
            .setContentTitle(title != null ? title : "FoxTrack")
            .setContentText(body != null ? body : "")
            .setAutoCancel(true)
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setSound(FoxTrackNotificationAlarmHelper.getSoundUri(context))
            .setContentIntent(contentIntent);

        if (largeIconBase64 != null && !largeIconBase64.isEmpty()) {
            try {
                byte[] decoded = Base64.decode(largeIconBase64, Base64.DEFAULT);
                Bitmap bitmap = BitmapFactory.decodeByteArray(decoded, 0, decoded.length);
                if (bitmap != null) {
                    builder.setLargeIcon(bitmap);
                }
            } catch (Exception ignored) {
                // Fallback gracefully to smallIcon only
            }
        }

        NotificationManager manager = (NotificationManager) context.getSystemService(
            Context.NOTIFICATION_SERVICE
        );
        if (manager != null) {
            manager.notify(id, builder.build());
        }

        SharedPreferences prefs = context.getSharedPreferences(
            FoxTrackNotificationAlarmHelper.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        if (repeatDaily) {
            try {
                String saved = prefs.getString(String.valueOf(id), null);
                if (saved != null) {
                    JSONObject data = new JSONObject(saved);
                    data.put("hour", hour);
                    data.put("minute", minute);
                    FoxTrackNotificationAlarmHelper.scheduleFromJson(context, data);
                }
            } catch (Exception ignored) {
                // Ignore reschedule failure
            }
        } else {
            prefs.edit().remove(String.valueOf(id)).apply();
        }
    }
}
