package il.haalfasi.spekim;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.view.KeyEvent;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;

/** הספקים – מעטפת אנדרואיד: WebView עם הדף מתוך assets, שמירה בקובץ, מקשים, תזכורות ושיתוף. בלי רשת. */
public class MainActivity extends Activity {
    private WebView web;
    private boolean pageReady = false;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Window w = getWindow();
        w.setStatusBarColor(Color.parseColor("#4F378B"));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) w.setNavigationBarColor(Color.parseColor("#F4EFF8"));

        web = new WebView(this);
        web.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setTextZoom(100);                 // גודל הטקסט נקבע בתוך האפליקציה
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new WebViewClient() {
            @Override public void onPageFinished(WebView v, String url) { pageReady = true; }
            @Override public boolean shouldOverrideUrlLoading(WebView v, String url) { return !url.startsWith("file:///android_asset/"); }   // אין יציאה לרשת
        });
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        setContentView(web);

        String url = "file:///android_asset/www/index.html";
        if (getIntent() != null && getIntent().getBooleanExtra("kollel", false)) url += "#kollel";
        web.loadUrl(url);
        web.requestFocus();

        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent != null && intent.getBooleanExtra("kollel", false) && pageReady) js("App.openKollel()");
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (pageReady) js("App.flush()");
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (pageReady) js("App.resume()");
    }

    private void js(String code) { web.evaluateJavascript("try{" + code + "}catch(e){}", null); }

    @Override
    public void onBackPressed() {
        if (!pageReady) { super.onBackPressed(); return; }
        web.evaluateJavascript("(function(){try{return App.back()}catch(e){return false}})()", value -> {
            if (!"true".equals(value)) moveTaskToBack(true);   // לא סוגרים – רק מסתירים, כמו מסך הבית
        });
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        int code = e.getKeyCode();
        // מקש OK (מרכז החצים) → Enter, כדי שהדף יקבל אותו באופן אחיד
        if (code == KeyEvent.KEYCODE_DPAD_CENTER) {
            KeyEvent enter = new KeyEvent(e.getDownTime(), e.getEventTime(), e.getAction(), KeyEvent.KEYCODE_ENTER, e.getRepeatCount(), e.getMetaState(), e.getDeviceId(), e.getScanCode(), e.getFlags(), e.getSource());
            if (e.getAction() == KeyEvent.ACTION_DOWN) js("App.key()");
            return web.dispatchKeyEvent(enter);
        }
        if (code == KeyEvent.KEYCODE_MENU) {
            if (e.getAction() == KeyEvent.ACTION_UP && pageReady) js("App.menu()");
            return true;
        }
        return super.dispatchKeyEvent(e);
    }

    /* ---------- הגשר לדף ---------- */
    private class Bridge {
        private File data() { return new File(getFilesDir(), "spekim.json"); }

        @JavascriptInterface
        public String load() {
            File f = data();
            if (!f.exists()) { File b = new File(getFilesDir(), "spekim.json.bak"); if (b.exists()) f = b; else return null; }
            try (FileInputStream in = new FileInputStream(f)) {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[8192]; int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                return new String(out.toByteArray(), StandardCharsets.UTF_8);
            } catch (Exception ex) { return null; }
        }

        @JavascriptInterface
        public synchronized boolean save(String json) {
            File f = data(), tmp = new File(getFilesDir(), "spekim.json.tmp"), bak = new File(getFilesDir(), "spekim.json.bak");
            try (FileOutputStream out = new FileOutputStream(tmp)) {
                out.write(json.getBytes(StandardCharsets.UTF_8));
                out.getFD().sync();
            } catch (Exception ex) { return false; }
            if (f.exists()) { bak.delete(); f.renameTo(bak); }
            return tmp.renameTo(f);
        }

        @JavascriptInterface
        public void vibrate(int ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v == null) return;
                if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
                else v.vibrate(ms);
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void share(String text) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_TEXT, text);
                try { startActivity(Intent.createChooser(i, "שיתוף")); } catch (Exception ignored) { }
            });
        }

        @JavascriptInterface
        public void setDark(boolean dark) {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) getWindow().setNavigationBarColor(Color.parseColor(dark ? "#211F26" : "#F4EFF8"));
                getWindow().setStatusBarColor(Color.parseColor(dark ? "#141218" : "#4F378B"));
            });
        }

        @JavascriptInterface
        public void schedule(int id, double atMs, String title, String text) {
            Reminders.schedule(MainActivity.this, id, (long) atMs, title, text);
        }

        @JavascriptInterface
        public void cancel(int id) {
            Reminders.cancel(MainActivity.this, id);
        }
    }
}
