package de.vaitage.reelzept;

import android.app.Activity;
import android.graphics.Color;
import android.net.Uri;
import android.os.Handler;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.ValueCallback;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Lädt einen geteilten Beitrag in einem eigenen WebView und liest nur dessen Text aus. Die Seite hat keinen Zugriff auf die App. */
final class PostReader {
    interface Done {
        void ok(String json);
        void fail(String why);
    }

    private static final Pattern INSTA = Pattern.compile("^https?://(?:www\\.|m\\.)?instagram\\.com/(?:[A-Za-z0-9._]+/)?(?:reels?|p|tv)/([A-Za-z0-9_-]{5,})");
    private static final String DESKTOP = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/%s Safari/537.36";

    private final Activity act;
    private final FrameLayout root;
    private final String script;
    private final Handler h = new Handler();
    private WebView web;
    private LinearLayout shown;
    private Done done;
    private long until;
    private String lastError;
    private boolean forVideo;
    private List<String> pages = new ArrayList<String>();
    private final Set<String> seen = Collections.synchronizedSet(new LinkedHashSet<String>());
    String agent = "Mozilla/5.0";

    PostReader(Activity act, FrameLayout root, String script) {
        this.act = act;
        this.root = root;
        this.script = script;
    }

    private static String embed(String url) {
        Matcher m = INSTA.matcher(url);
        return m.find() ? "https://www.instagram.com/p/" + m.group(1) + "/embed/captioned/" : null;
    }

    private static boolean isWeb(Uri u) { return "https".equals(u.getScheme()) || "http".equals(u.getScheme()); }

    private WebView create(final boolean hidden) {
        final WebView w = new WebView(act);
        WebSettings s = w.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);
        Matcher v = Pattern.compile("Chrome/([\\d.]+)").matcher(s.getUserAgentString());
        // Desktop-Ansicht: dort steht der ganze Beitragstext auf der Seite
        if (hidden) {
            agent = String.format(DESKTOP, v.find() ? v.group(1) : "130.0.0.0");
            s.setUserAgentString(agent);
            s.setMediaPlaybackRequiresUserGesture(!forVideo); // das Skript schaltet stumm
        }
        w.setWebViewClient(new WebViewClient() {
            @Override
            @SuppressWarnings("deprecation")
            public boolean shouldOverrideUrlLoading(WebView v, String url) { return !isWeb(Uri.parse(url)); } // intent:// und fb:// nicht folgen

            @Override
            public void onPageFinished(WebView v, String url) {
                if (hidden && !forVideo && v == web && url.indexOf("/embed/") < 0) {
                    String e = embed(url); // Kurzlinks (/share/...) landen erst hier beim echten Beitrag
                    if (e != null) v.loadUrl(e);
                }
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                String u = r.getUrl().toString(), p = r.getUrl().getPath();
                if (forVideo && p != null && p.endsWith(".mp4") && seen.size() < 6) seen.add(u.replaceAll("&byte(?:start|end)=\\d+", ""));
                return null;
            }

            @Override
            public void onReceivedError(WebView v, WebResourceRequest r, android.webkit.WebResourceError e) {
                if (r.isForMainFrame()) lastError = e.getErrorCode() == ERROR_HOST_LOOKUP || e.getErrorCode() == ERROR_CONNECT ? "offline" : "timeout";
            }
        });
        return w;
    }

    void read(String url, Done d) {
        close();
        forVideo = false;
        String e = embed(url);
        start(e != null ? e : url, 25000, d);
    }

    /** Sucht die Videoadresse: bei Instagram erst in der Einbettung, dann auf der Beitragsseite. */
    void video(String url, Done d) {
        close();
        forVideo = true;
        pages = new ArrayList<String>();
        String e = embed(url);
        if (e != null) {
            pages.add(e);
            pages.add(e.replace("/p/", "/reel/").replace("embed/captioned/", ""));
        } else pages.add(url);
        start(pages.remove(0), 15000, d);
    }

    private void start(String url, int wait, Done d) {
        done = d;
        lastError = null;
        seen.clear();
        web = create(true);
        root.addView(web, 0, new FrameLayout.LayoutParams(-1, -1)); // liegt unter der Oberfläche
        until = System.currentTimeMillis() + wait;
        web.loadUrl(url);
        h.postDelayed(poll, 900);
    }

    private final Runnable poll = new Runnable() {
        @Override
        public void run() {
            final WebView w = web;
            if (w == null || done == null) return;
            if (lastError != null) { fail(lastError); return; }
            w.evaluateJavascript(script, new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String r) {
                    if (w != web || done == null) return;
                    boolean late = System.currentTimeMillis() > until;
                    if (forVideo) { videoStep(r, late); return; }
                    boolean ready = r != null && r.contains("\"ready\":true");
                    if (ready || (late && r != null && !"null".equals(r))) {
                        Done d = done;
                        close();
                        d.ok(r);
                    } else if (late) fail("timeout");
                    else h.postDelayed(poll, 700);
                }
            });
            // antwortet die Seite gar nicht, trotzdem irgendwann aufgeben
            h.removeCallbacks(giveUp);
            h.postDelayed(giveUp, Math.max(1000, until + 4000 - System.currentTimeMillis()));
        }
    };

    private void videoStep(String r, boolean late) {
        java.util.List<String> all = new ArrayList<String>();
        try {
            org.json.JSONArray v = new org.json.JSONObject(r).getJSONArray("videos");
            for (int i = 0; i < v.length(); i++) all.add(v.getString(i));
        } catch (org.json.JSONException e) { /* Seite noch nicht so weit */ }
        synchronized (seen) { all.addAll(seen); }
        // direkte Adressen sofort nehmen; abgefangene Spuren erst sammeln (Bild und Ton kommen getrennt)
        if (all.size() > seen.size() || (late && !all.isEmpty())) {
            Done d = done;
            close();
            d.ok(new org.json.JSONArray(all).toString());
        } else if (!late) h.postDelayed(poll, 800);
        else if (!pages.isEmpty()) {
            Done d = done;
            List<String> rest = pages;
            close();
            pages = rest;
            start(pages.remove(0), 15000, d);
        } else fail("novideo");
    }

    private final Runnable giveUp = new Runnable() {
        @Override
        public void run() { if (done != null && shown == null) fail("timeout"); }
    };

    private void fail(String why) {
        Done d = done;
        close();
        if (d != null) d.fail(why);
    }

    /** Beitrag sichtbar öffnen, z. B. um sich anzumelden oder den Text aufzuklappen. */
    void open(String url, boolean dark, Done d) {
        close();
        forVideo = false;
        done = d;
        web = create(false);
        shown = new LinearLayout(act);
        shown.setOrientation(LinearLayout.VERTICAL);
        shown.setBackgroundColor(dark ? 0xFF101713 : 0xFFEEF2EE);
        LinearLayout bar = new LinearLayout(act);
        bar.setGravity(Gravity.CENTER_VERTICAL);
        Button back = button("Abbrechen", Color.TRANSPARENT, dark ? Color.WHITE : 0xFF17231C), take = button("Text übernehmen", 0xFF1D5C41, Color.WHITE);
        bar.addView(back, new LinearLayout.LayoutParams(0, -2, 1));
        bar.addView(take, new LinearLayout.LayoutParams(0, -2, 1.5f));
        shown.addView(bar, new LinearLayout.LayoutParams(-1, -2));
        shown.addView(web, new LinearLayout.LayoutParams(-1, 0, 1));
        root.addView(shown, new FrameLayout.LayoutParams(-1, -1));
        back.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) { cancel(); }
        });
        take.setOnClickListener(new View.OnClickListener() {
            @Override
            public void onClick(View v) {
                final WebView w = web;
                if (w == null) return;
                w.evaluateJavascript(script, new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String r) {
                        if (w != web || done == null) return;
                        Done x = done;
                        close();
                        x.ok(r == null ? "null" : r);
                    }
                });
            }
        });
        web.loadUrl(url);
    }

    private Button button(String t, int bg, int fg) {
        Button b = new Button(act);
        b.setText(t);
        b.setAllCaps(false);
        b.setTextColor(fg);
        b.setTextSize(16);
        b.setBackgroundColor(bg);
        b.setMinHeight((int) (52 * act.getResources().getDisplayMetrics().density));
        return b;
    }

    boolean isShown() { return shown != null; }

    /** Zurück-Taste im geöffneten Beitrag. */
    void back() {
        if (web != null && web.canGoBack()) web.goBack();
        else cancel();
    }

    void cancel() {
        Done d = done;
        close();
        if (d != null) d.ok("null");
    }

    void close() {
        h.removeCallbacks(poll);
        h.removeCallbacks(giveUp);
        done = null;
        if (shown != null) { root.removeView(shown); shown = null; }
        if (web != null) {
            WebView w = web;
            web = null;
            w.stopLoading();
            if (w.getParent() != null) ((ViewGroup) w.getParent()).removeView(w);
            w.destroy();
        }
    }
}
