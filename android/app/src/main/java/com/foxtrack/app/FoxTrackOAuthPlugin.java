package com.foxtrack.app;

import android.content.Intent;
import android.net.Uri;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "FoxTrackOAuth")
public class FoxTrackOAuthPlugin extends Plugin {
    private static String pendingCallbackUrl = null;

    public static synchronized void setPendingCallbackUrl(String url) {
        pendingCallbackUrl = url;
    }

    public static synchronized String takePendingCallbackUrl() {
        String url = pendingCallbackUrl;
        pendingCallbackUrl = null;
        return url;
    }

    @PluginMethod
    public void openUrl(PluginCall call) {
        String url = call.getString("url");
        if (url == null || url.isEmpty()) {
            call.reject("Missing OAuth URL");
            return;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception ex) {
            call.reject("Failed to open OAuth browser", ex);
        }
    }

    @PluginMethod
    public void consumePendingUrl(PluginCall call) {
        JSObject result = new JSObject();
        result.put("url", takePendingCallbackUrl());
        call.resolve(result);
    }
}
