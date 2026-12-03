package com.marjamawthooq.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.speech.RecognizerIntent;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.util.ArrayList;

/**
 * مرجع موثوق — تطبيق WebView يعرض الواجهة المحلّية (app.html) من assets،
 * ويفتح روابط المصادر وأدوات الذكاء الاصطناعي في المتصفح الخارجي،
 * وينسخ سؤال المستخدم إلى الحافظة عبر جسر JavaScript.
 */
public class MainActivity extends Activity {

    private WebView webView;

    /** جسر بين JavaScript وأندرويد: فتح رابط خارجي + نسخ نص. */
    public static class WebBridge {
        private final Context ctx;
        WebBridge(Context c) { this.ctx = c; }

        @JavascriptInterface
        public void openUrl(String url) {
            try {
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
            } catch (Exception e) {
                Toast.makeText(ctx, "تعذّر فتح الرابط", Toast.LENGTH_SHORT).show();
            }
        }

        @JavascriptInterface
        public void copy(String text) {
            try {
                ClipboardManager cm = (ClipboardManager) ctx.getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("question", text));
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void startVoice() {
            if (ctx instanceof MainActivity) ((MainActivity) ctx).startVoiceInput();
        }
    }

    private static final int REQ_VOICE = 1001;

    /** يفتح واجهة التعرّف الصوتي في النظام (عربي) ويعيد النص إلى الصفحة. */
    public void startVoiceInput() {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                try {
                    Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ar");
                    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, "ar");
                    i.putExtra(RecognizerIntent.EXTRA_PROMPT, "تكلّم الآن…");
                    startActivityForResult(i, REQ_VOICE);
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "خدمة التعرّف الصوتي غير متوفرة على الجهاز", Toast.LENGTH_SHORT).show();
                    if (webView != null) webView.evaluateJavascript("window.onVoiceError && window.onVoiceError('خدمة الصوت غير متوفرة')", null);
                }
            }
        });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_VOICE && resultCode == RESULT_OK && data != null) {
            ArrayList<String> r = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (r != null && !r.isEmpty()) {
                String safe = r.get(0).replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ").replace("\r", " ");
                if (webView != null) webView.evaluateJavascript("window.onVoiceResult && window.onVoiceResult('" + safe + "')", null);
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        webView = new WebView(this);
        setContentView(webView);

        WebSettings s = webView.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setTextZoom(100);
        // تمكين الصفحة المحلّية (file://) من استدعاء واجهات المصادر الحيّة (الدرر، القرآن...) دون قيد CORS.
        // آمن هنا لأن التطبيق لا يحمّل محتوى ويب خارجياً داخل WebView، بل يجلب بيانات فقط.
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);

        webView.addJavascriptInterface(new WebBridge(this), "AndroidApp");

        // أي رابط http/https يُفتح في المتصفح الخارجي؛ وملفّات asset المحلّية تبقى داخل التطبيق.
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return openExternally(request.getUrl().toString());
            }

            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openExternally(url);
            }

            private boolean openExternally(String url) {
                if (url == null) return false;
                if (url.startsWith("http://") || url.startsWith("https://")) {
                    try {
                        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(i);
                    } catch (Exception ignored) { }
                    return true;
                }
                return false;
            }
        });

        webView.loadUrl("file:///android_asset/app.html");
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }
}
