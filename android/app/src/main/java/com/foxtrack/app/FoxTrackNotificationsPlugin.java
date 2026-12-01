package com.foxtrack.app;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

@CapacitorPlugin(name = "FoxTrackNotifications")
public class FoxTrackNotificationsPlugin extends Plugin {

    @PluginMethod
    public void schedule(PluginCall call) {
        Integer id = call.getInt("id");
        String title = call.getString("title", "FoxTrack");
        if (id == null) {
            call.reject("Missing notification id");
            return;
        }
        try {
            JSONObject data = new JSONObject();
            data.put("id", id);
            data.put("title", title);
            data.put("body", call.getString("body", ""));
            data.put(
                "channelId",
                call.getString("channelId", FoxTrackNotificationAlarmHelper.DEFAULT_CHANNEL_ID)
            );
            data.put("largeIconBase64", call.getString("largeIconBase64", ""));
            data.put("repeatDaily", Boolean.TRUE.equals(call.getBoolean("repeatDaily", false)));
            data.put("hour", call.getInt("hour", 9));
            data.put("minute", call.getInt("minute", 0));
            Double atMillis = call.getDouble("atMillis");
            data.put("atMillis", atMillis != null ? atMillis.longValue() : System.currentTimeMillis() + 1000L);

            FoxTrackNotificationAlarmHelper.scheduleFromJson(getContext(), data);
            call.resolve();
        } catch (Exception ex) {
            call.reject("Failed to schedule notification", ex);
        }
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        Integer id = call.getInt("id");
        if (id == null) {
            call.reject("Missing notification id");
            return;
        }
        FoxTrackNotificationAlarmHelper.cancel(getContext(), id);
        call.resolve();
    }
}
