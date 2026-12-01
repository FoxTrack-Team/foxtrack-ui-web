package com.foxtrack.app;

import android.app.AlarmManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import java.util.Calendar;
import org.json.JSONException;
import org.json.JSONObject;

final class FoxTrackNotificationAlarmHelper {

    static final String PREFS_NAME = "foxtrack_notifications";
    static final String DEFAULT_CHANNEL_ID = "foxtrack_reminders";

    private FoxTrackNotificationAlarmHelper() {}

    static Uri getSoundUri(Context context) {
        return Uri.parse(
            ContentResolver.SCHEME_ANDROID_RESOURCE +
                "://" +
                context.getPackageName() +
                "/raw/foxtrack_chime"
        );
    }

    static void ensureChannel(Context context, String channelId) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        String resolvedId = (channelId != null && !channelId.isEmpty())
            ? channelId
            : DEFAULT_CHANNEL_ID;
        NotificationManager manager = (NotificationManager) context.getSystemService(
            Context.NOTIFICATION_SERVICE
        );
        if (manager == null || manager.getNotificationChannel(resolvedId) != null) {
            return;
        }
        NotificationChannel channel = new NotificationChannel(
            resolvedId,
            "Reminders",
            NotificationManager.IMPORTANCE_HIGH
        );
        channel.setDescription("Task and habit reminders with FoxTrack chime");
        channel.enableVibration(true);
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        channel.setSound(getSoundUri(context), attrs);
        manager.createNotificationChannel(channel);
    }

    static void scheduleFromJson(Context context, JSONObject data) throws JSONException {
        int id = data.getInt("id");
        String title = data.optString("title", "FoxTrack");
        String body = data.optString("body", "");
        String channelId = data.optString("channelId", DEFAULT_CHANNEL_ID);
        String largeIconBase64 = data.optString("largeIconBase64", "");
        boolean repeatDaily = data.optBoolean("repeatDaily", false);
        int hour = data.optInt("hour", 9);
        int minute = data.optInt("minute", 0);
        long atMillis = data.optLong("atMillis", 0L);

        if (repeatDaily) {
            atMillis = computeNextDailyTrigger(hour, minute);
        }
        if (atMillis <= System.currentTimeMillis() && !repeatDaily) {
            return;
        }

        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putString(String.valueOf(id), data.toString()).apply();

        Intent intent = new Intent(context, FoxTrackNotificationReceiver.class);
        intent.putExtra("id", id);
        intent.putExtra("title", title);
        intent.putExtra("body", body);
        intent.putExtra("channelId", channelId);
        intent.putExtra("largeIconBase64", largeIconBase64);
        intent.putExtra("repeatDaily", repeatDaily);
        intent.putExtra("hour", hour);
        intent.putExtra("minute", minute);

        PendingIntent pendingIntent = PendingIntent.getBroadcast(
            context,
            id,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            if (alarmManager.canScheduleExactAlarms()) {
                alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pendingIntent);
            } else {
                alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pendingIntent);
            }
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            alarmManager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, atMillis, pendingIntent);
        } else {
            alarmManager.setExact(AlarmManager.RTC_WAKEUP, atMillis, pendingIntent);
        }
    }

    static void cancel(Context context, int id) {
        Intent intent = new Intent(context, FoxTrackNotificationReceiver.class);
        PendingIntent pendingIntent = PendingIntent.getBroadcast(
            context,
            id,
            intent,
            PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
        );
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (pendingIntent != null && alarmManager != null) {
            alarmManager.cancel(pendingIntent);
            pendingIntent.cancel();
        }
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().remove(String.valueOf(id)).apply();
    }

    static long computeNextDailyTrigger(int hour, int minute) {
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hour);
        cal.set(Calendar.MINUTE, minute);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }
        return cal.getTimeInMillis();
    }
}
