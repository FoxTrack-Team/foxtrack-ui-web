package com.foxtrack.app;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;
import org.json.JSONObject;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(FoxTrackNotificationsPlugin.class);
        registerPlugin(FoxTrackOAuthPlugin.class);
        super.onCreate(savedInstanceState);

        getOnBackPressedDispatcher().addCallback(
            this,
            new OnBackPressedCallback(true) {
                @Override
                public void handleOnBackPressed() {
                    WebView webView = getBridge() != null ? getBridge().getWebView() : null;
                    if (webView != null && webView.canGoBack()) {
                        webView.goBack();
                        return;
                    }
                    setEnabled(false);
                    getOnBackPressedDispatcher().onBackPressed();
                    setEnabled(true);
                }
            }
        );

        handleOAuthIntent(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        handleOAuthIntent(intent);
    }

    private void handleOAuthIntent(Intent intent) {
        Uri data = intent != null ? intent.getData() : null;
        if (data == null || !"com.foxtrack.app".equals(data.getScheme())) {
            return;
        }
        String url = data.toString();
        FoxTrackOAuthPlugin.setPendingCallbackUrl(url);
        if (getBridge() != null) {
            String detail = "{\"url\":" + JSONObject.quote(url) + "}";
            getBridge().triggerWindowJSEvent("foxtrackOAuthCallback", detail);
        }
    }
}
