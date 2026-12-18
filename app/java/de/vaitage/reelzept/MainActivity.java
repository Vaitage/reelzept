package de.vaitage.reelzept;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.security.MessageDigest;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Iterator;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

public class MainActivity extends Activity {
    /** Von hier holt die App ihre Updates. */
    static final String UPDATES = "https://raw.githubusercontent.com/Vaitage/reelzept/main/download/";
    private static final String HOME = "https://reelzept.invalid/";
    private static final int EXPORT = 1, IMPORT = 2;

    private final ExecutorService work = Executors.newSingleThreadExecutor(), net = Executors.newCachedThreadPool();
    private FrameLayout root;
    private WebView ui;
    private PostReader post;
    private Secret secret, geminiKey;
    private Uri sharedVideo;
    private volatile int job, updateJob;
    private static java.lang.ref.WeakReference<MainActivity> open;
    private Bring bring;
    private String shared;
    private boolean loaded;
    private int fileCall;

    @Override
    @SuppressLint("SetJavaScriptEnabled")
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        open = new java.lang.ref.WeakReference<MainActivity>(this);
        secret = new Secret(this, "bring");
        geminiKey = new Secret(this, "gemini");
        bring = new Bring("https://api.getbring.com/rest/", secret);
        root = new FrameLayout(this);
        ui = new WebView(this);
        root.addView(ui, new FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        post = new PostReader(this, root, asset("extract.js"));
        WebSettings s = ui.getSettings();
        s.setJavaScriptEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        ui.setWebViewClient(new Local());
        ui.addJavascriptInterface(new Bridge(), "Native");
        colors();
        if (state == null) keep(getIntent());
        ui.loadUrl(HOME + "index.html?t=" + theme() + (dark() ? "&dark" : ""));
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        keep(i);
        if (shared != null || (sharedVideo != null && Intent.ACTION_SEND.equals(i.getAction()))) {
            post.cancel();
            if (loaded) ui.evaluateJavascript("App.shared()", null);
        }
    }

    private void keep(Intent i) {
        if (i == null || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        CharSequence t = null;
        Uri v = i.getType() != null && i.getType().startsWith("video/") ? (Uri) i.getParcelableExtra(Intent.EXTRA_STREAM) : null;
        if (v != null && "content".equals(v.getScheme())) { sharedVideo = v; shared = "video:"; return; }
        if (Intent.ACTION_SEND.equals(i.getAction())) t = i.getCharSequenceExtra(Intent.EXTRA_TEXT);
        else if ("android.intent.action.PROCESS_TEXT".equals(i.getAction())) t = i.getCharSequenceExtra("android.intent.extra.PROCESS_TEXT");
        if (t != null && t.length() > 0) shared = t.length() > 20000 ? t.subSequence(0, 20000).toString() : t.toString();
    }

    private boolean dark() { return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES; }

    private String theme() {
        String t = getSharedPreferences("app", MODE_PRIVATE).getString("theme", "");
        return t.matches("blume|sterne|feen") ? t : "";
    }

    private void colors() {
        String t = theme();
        int bg = t.equals("blume") ? (dark() ? 0xFF2A1220 : 0xFFFDEEF3) : t.equals("sterne") ? (dark() ? 0xFF0F1230 : 0xFFEFF2FF)
                : t.equals("feen") ? (dark() ? 0xFF1E1436 : 0xFFF6F0FF) : dark() ? 0xFF101713 : 0xFFEEF2EE;
        root.setBackgroundColor(bg);
        ui.setBackgroundColor(bg);
        getWindow().setStatusBarColor(bg);
        getWindow().getDecorView().setSystemUiVisibility(dark() ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        colors();
        if (loaded) ui.evaluateJavascript("App.dark(" + dark() + ")", null);
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (post.isShown()) { post.back(); return; }
        if (!loaded) { super.onBackPressed(); return; }
        ui.evaluateJavascript("App.back()", new android.webkit.ValueCallback<String>() {
            @Override
            public void onReceiveValue(String r) { if (!"true".equals(r)) moveTaskToBack(true); }
        });
    }

    @Override
    protected void onDestroy() {
        post.close();
        root.removeView(ui);
        ui.destroy();
        work.shutdown();
        net.shutdown();
        super.onDestroy();
    }

    /* ---------- Oberfläche aus dem App-Paket ausliefern ---------- */
    private String asset(String name) {
        try { return new String(Http.read(getAssets().open(name), 1 << 22), "UTF-8"); }
        catch (IOException e) { throw new IllegalStateException(e); }
    }

    private final class Local extends WebViewClient {
        @Override
        @SuppressWarnings("deprecation")
        public boolean shouldOverrideUrlLoading(WebView v, String url) { return true; }

        @Override
        public void onPageFinished(WebView v, String url) { loaded = true; }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            String u = r.getUrl().toString();
            try {
                if (u.startsWith(HOME)) {
                    String p = r.getUrl().getPath().substring(1);
                    if (p.matches("img/[a-z0-9]{6,40}\\.jpg")) return new WebResourceResponse("image/jpeg", null, new FileInputStream(image(p.substring(4, p.length() - 4))));
                    if (p.matches("[a-z]+\\.(html|css|js|svg|woff2)")) {
                        String type = p.endsWith("html") ? "text/html" : p.endsWith("css") ? "text/css" : "application/javascript";
                        if (p.endsWith("svg")) type = "image/svg+xml";
                        if (p.endsWith("woff2")) return new WebResourceResponse("font/woff2", null, getAssets().open(p));
                        return new WebResourceResponse(type, "UTF-8", getAssets().open(p));
                    }
                }
            } catch (IOException e) { /* fehlendes Bild: leere Antwort */ }
            return new WebResourceResponse("text/plain", "UTF-8", new ByteArrayInputStream(new byte[0]));
        }
    }

    /* ---------- Aufrufe aus der Oberfläche ---------- */
    private void reply(final int id, final boolean ok, final String json) {
        runOnUiThread(new Runnable() {
            @Override
            public void run() { if (!isDestroyed()) ui.evaluateJavascript("App.cb(" + id + "," + ok + "," + json + ")", null); }
        });
    }

    private void fail(int id, Throwable e) {
        String m = e.getMessage();
        if (e instanceof javax.net.ssl.SSLException) m = "Keine sichere Verbindung möglich.";
        else if (e instanceof java.net.SocketException) m = "offline";
        reply(id, false, JSONObject.quote(m == null ? "Unerwarteter Fehler" : m));
    }

    private final class Bridge {
        @JavascriptInterface
        public void call(final int id, final String method, String args) {
            final JSONObject a;
            try { a = new JSONObject(args); } catch (Exception e) { fail(id, e); return; }
            if (method.matches("readPost|findVideo|openPost|cancelPost|takeShared|shareText|openUrl|openBring|theme|exportBackup|importBackup")) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() { try { onUi(id, method, a); } catch (Exception e) { fail(id, e); } }
                });
            } else {
                (method.matches("info|load|save|deleteImage") ? work : net).execute(new Runnable() {
                    @Override
                    public void run() { try { reply(id, true, background(method, a)); } catch (Throwable e) { fail(id, e); } }
                });
            }
        }
    }

    private void onUi(final int id, String method, JSONObject a) throws Exception {
        if (method.equals("takeShared")) {
            String t = shared;
            shared = null;
            reply(id, true, t == null ? "null" : JSONObject.quote(t));
        } else if (method.equals("cancelPost")) {
            job++;
            post.close();
            reply(id, true, "true");
        } else if (method.equals("readPost") || method.equals("findVideo") || method.equals("openPost")) {
            PostReader.Done d = new PostReader.Done() {
                @Override
                public void ok(String json) { reply(id, true, json); }

                @Override
                public void fail(String why) { reply(id, false, JSONObject.quote(why)); }
            };
            if (method.equals("readPost")) post.read(web(a.getString("url")), d);
            else if (method.equals("findVideo")) post.video(web(a.getString("url")), d);
            else post.open(web(a.getString("url")), dark(), d);
        } else if (method.equals("shareText")) {
            Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, a.getString("text")).putExtra(Intent.EXTRA_SUBJECT, a.optString("title"));
            startActivity(Intent.createChooser(i, "Rezept teilen"));
            reply(id, true, "true");
        } else if (method.equals("openUrl")) {
            startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(web(a.getString("url")))));
            reply(id, true, "true");
        } else if (method.equals("theme")) {
            getSharedPreferences("app", MODE_PRIVATE).edit().putString("theme", a.getString("name")).apply();
            colors();
            reply(id, true, "true");
        } else if (method.equals("openBring")) {
            Intent i = getPackageManager().getLaunchIntentForPackage("ch.publisheria.bring");
            if (i == null) throw new IOException("Die Bring-App ist auf diesem Handy nicht installiert.");
            startActivity(i);
            reply(id, true, "true");
        } else {
            boolean out = method.equals("exportBackup");
            Intent i = new Intent(out ? Intent.ACTION_CREATE_DOCUMENT : Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
            i.setType(out ? "application/json" : "*/*");
            if (out) i.putExtra(Intent.EXTRA_TITLE, "Reelzept-Sicherung " + new SimpleDateFormat("yyyy-MM-dd", Locale.GERMANY).format(new Date()) + ".json");
            fileCall = id;
            try { startActivityForResult(i, out ? EXPORT : IMPORT); }
            catch (ActivityNotFoundException e) { throw new IOException("Auf diesem Handy fehlt eine Dateien-App."); }
        }
    }

    private static String web(String url) throws IOException {
        if (!url.startsWith("https://") && !url.startsWith("http://")) throw new IOException("Das ist kein Internet-Link.");
        return url.startsWith("http://") ? "https://" + url.substring(7) : url;
    }

    private String background(String method, JSONObject a) throws Exception {
        if (method.equals("info")) {
            PackageInfo p = getPackageManager().getPackageInfo(getPackageName(), 0);
            String s = secret.get();
            int before = getSharedPreferences("app", MODE_PRIVATE).getInt("version", 0);
            if (before != p.versionCode) {
                getSharedPreferences("app", MODE_PRIVATE).edit().putInt("version", p.versionCode).apply();
                new File(getCacheDir(), "update.apk").delete();
            }
            boolean fresh = before != p.versionCode && p.lastUpdateTime != p.firstInstallTime;
            return new JSONObject().put("updated", fresh).put("version", p.versionName).put("versionCode", p.versionCode).put("dark", dark()).put("theme", theme())
                    .put("gemini", geminiKey.get() != null).put("bring", s != null).put("bringMail", s == null ? "" : new JSONObject(s).optString("mail")).toString();
        }
        if (method.equals("load")) return load();
        if (method.equals("save")) {
            String d = a.getString("data");
            new JSONObject(d); // nur Gültiges speichern
            write(new File(getFilesDir(), "rezepte.json"), d.getBytes("UTF-8"));
            return "true";
        }
        if (method.equals("saveImage")) {
            Http.Reply r = Http.send("GET", web(a.getString("url")), null, null, null, 12 << 20);
            if (r.code != 200) throw new IOException("Bild nicht erreichbar");
            storeImage(a.getString("id"), r.body);
            return "true";
        }
        if (method.equals("deleteImage")) { image(a.getString("id")).delete(); return "true"; }
        if (method.equals("bringLogin")) { bring.login(a.getString("email"), a.getString("password")); return "true"; }
        if (method.equals("bringLogout")) { secret.set(null); return "true"; }
        if (method.equals("bringLists")) return bring.lists().toString();
        if (method.equals("bringAdd")) { bring.add(a.getString("list"), a.getJSONArray("items")); return "true"; }
        if (method.equals("geminiKey")) {
            String k = a.optString("key").trim();
            if (k.length() > 0) {
                if (!k.matches("[A-Za-z0-9_.-]{20,200}")) throw new IOException("geminikey");
                new Gemini(GEMINI, k).check();
            }
            geminiKey.set(k.length() == 0 ? null : k);
            return "true";
        }
        if (method.equals("analyse")) return analyse(a);
        if (method.equals("checkUpdate")) return update().toString();
        if (method.equals("cancelUpdate")) { updateJob++; return "true"; }
        if (method.equals("installUpdate")) { install(); return "true"; }
        throw new IOException("Unbekannter Aufruf");
    }

    /* ---------- Video auswerten ---------- */
    private static final String GEMINI = "https://generativelanguage.googleapis.com/";

    private String analyse(JSONObject a) throws Exception {
        final int mine = ++job;
        String k = geminiKey.get();
        if (k == null) throw new IOException("geminikey");
        Gemini.Progress p = new Gemini.Progress() {
            @Override
            public void say(final String t) throws IOException {
                if (mine != job) throw new IOException("abgebrochen");
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() { if (!isDestroyed()) ui.evaluateJavascript("App.progress(" + JSONObject.quote(t) + ")", null); }
                });
            }
        };
        File dir = new File(getCacheDir(), "video" + mine);
        try {
            Video.Result v;
            JSONArray urls = a.optJSONArray("videos");
            if (urls != null) {
                p.say("Ich hole das Video …");
                java.util.List<String> l = new java.util.ArrayList<String>();
                for (int i = 0; i < urls.length(); i++) l.add(urls.getString(i));
                v = Video.load(l, post.agent, dir);
            } else {
                if (sharedVideo == null) throw new IOException("Bitte teile das Video noch einmal.");
                p.say("Ich öffne das Video …");
                dir.mkdirs();
                InputStream in = getContentResolver().openInputStream(sharedVideo);
                if (in == null) throw new IOException("Das Video lässt sich nicht lesen.");
                String type = getContentResolver().getType(sharedVideo);
                v = Video.result(new File(dir, "v.mp4"), type != null && type.matches("video/(mp4|webm|3gpp|mpeg)") ? type : "video/mp4");
                Video.copy(in, v.file);
            }
            return JSONObject.quote(new Gemini(GEMINI, k).analyse(v.file, v.mime, a.getString("prompt"), p));
        } finally {
            Video.clear(dir);
            dir.delete();
        }
    }

    /* ---------- Speicher ---------- */
    private String load() throws Exception {
        File f = new File(getFilesDir(), "rezepte.json"), b = new File(getFilesDir(), "rezepte.json.bak");
        if (!f.exists() && !b.exists()) return "null";
        try { return new JSONObject(new String(Http.read(new FileInputStream(f), 64 << 20), "UTF-8")).toString(); }
        catch (Exception e) { return new JSONObject(new String(Http.read(new FileInputStream(b), 64 << 20), "UTF-8")).toString(); }
    }

    private static void write(File f, byte[] data) throws IOException {
        File tmp = new File(f.getPath() + ".tmp"), bak = new File(f.getPath() + ".bak");
        FileOutputStream o = new FileOutputStream(tmp);
        try { o.write(data); o.getFD().sync(); } finally { o.close(); }
        if (f.exists()) f.renameTo(bak);
        if (!tmp.renameTo(f)) throw new IOException("Kein Platz auf dem Handy?");
    }

    private File image(String id) throws IOException {
        if (!id.matches("[a-z0-9]{6,40}")) throw new IOException("Ungültiges Bild");
        File d = new File(getFilesDir(), "img");
        d.mkdirs();
        return new File(d, id + ".jpg");
    }

    private void storeImage(String id, byte[] raw) throws IOException {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        BitmapFactory.decodeByteArray(raw, 0, raw.length, o);
        o.inSampleSize = Math.max(1, Integer.highestOneBit(Math.max(1, Math.min(o.outWidth, o.outHeight) / 640)));
        o.inJustDecodeBounds = false;
        Bitmap b = BitmapFactory.decodeByteArray(raw, 0, raw.length, o);
        if (b == null) throw new IOException("Kein Bild");
        FileOutputStream f = new FileOutputStream(image(id));
        try { b.compress(Bitmap.CompressFormat.JPEG, 82, f); } finally { f.close(); b.recycle(); }
    }

    @Override
    protected void onActivityResult(final int req, int res, Intent data) {
        final int id = fileCall;
        final Uri u = res == RESULT_OK && data != null ? data.getData() : null;
        if (u == null) { reply(id, true, "null"); return; }
        work.execute(new Runnable() {
            @Override
            public void run() {
                try { reply(id, true, req == EXPORT ? exportTo(u) : importFrom(u)); } catch (Throwable e) { fail(id, e); }
            }
        });
    }

    private String exportTo(Uri u) throws Exception {
        String d = load();
        JSONObject o = new JSONObject().put("app", "reelzept").put("format", 1).put("recipes", d.equals("null") ? new JSONArray() : new JSONObject(d).getJSONArray("recipes"));
        JSONObject img = new JSONObject();
        JSONArray rs = o.getJSONArray("recipes");
        for (int i = 0; i < rs.length(); i++) {
            String id = rs.getJSONObject(i).optString("image");
            if (id.length() == 0 || !image(id).exists()) continue;
            img.put(id, Base64.encodeToString(Http.read(new FileInputStream(image(id)), 12 << 20), Base64.NO_WRAP));
        }
        OutputStream out = getContentResolver().openOutputStream(u, "w");
        if (out == null) throw new IOException("Die Datei lässt sich nicht schreiben.");
        try { out.write(o.put("images", img).toString().getBytes("UTF-8")); } finally { out.close(); }
        return "true";
    }

    private String importFrom(Uri u) throws Exception {
        InputStream in = getContentResolver().openInputStream(u);
        if (in == null) throw new IOException("Die Datei lässt sich nicht lesen.");
        JSONObject o;
        try { o = new JSONObject(new String(Http.read(in, 200 << 20), "UTF-8")); } catch (org.json.JSONException e) { o = new JSONObject(); }
        if (!"reelzept".equals(o.optString("app"))) throw new IOException("Das ist keine Reelzept-Sicherung.");
        JSONObject img = o.optJSONObject("images");
        if (img != null) for (Iterator<String> k = img.keys(); k.hasNext();) {
            String id = k.next();
            if (!image(id).exists()) storeImage(id, Base64.decode(img.getString(id), Base64.DEFAULT));
        }
        return new JSONObject().put("recipes", o.getJSONArray("recipes")).toString();
    }

    /* ---------- Updates ---------- */
    private JSONObject update() throws Exception {
        Http.Reply r = Http.send("GET", UPDATES + "version.json", null, null, null, 1 << 16);
        if (r.code == 404) throw new IOException("Auf GitHub liegt noch keine Version bereit.");
        if (r.code != 200) throw new IOException("GitHub antwortet gerade nicht (Fehler " + r.code + ").");
        return new JSONObject(r.text());
    }

    /** Meldet der Oberfläche, was beim Aktualisieren gerade passiert. */
    static void tell(final JSONObject o) {
        final MainActivity a = open == null ? null : open.get();
        if (a == null) return;
        a.runOnUiThread(new Runnable() {
            @Override
            public void run() { if (!a.isDestroyed() && a.loaded) a.ui.evaluateJavascript("App.update(" + o + ")", null); }
        });
    }

    private static JSONObject phase(String p) throws org.json.JSONException { return new JSONObject().put("phase", p); }

    private String network() {
        try {
            android.net.NetworkInfo n = ((android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE)).getActiveNetworkInfo();
            if (n == null || !n.isConnected()) return "aus";
            if (n.getType() == android.net.ConnectivityManager.TYPE_WIFI) return "WLAN";
            return n.getType() == android.net.ConnectivityManager.TYPE_MOBILE ? "Mobilfunk" : "Internet";
        } catch (Exception e) { return "Internet"; }
    }

    private void install() throws Exception {
        final int mine = ++updateJob;
        tell(phase("connect").put("net", network()));
        long t = System.currentTimeMillis();
        JSONObject v = null;
        for (int i = 1; v == null; i++) {
            try { v = update(); }
            catch (IOException e) {
                boolean net = "offline".equals(e.getMessage()) || "timeout".equals(e.getMessage()) || e instanceof java.net.SocketException || e instanceof javax.net.ssl.SSLException;
                if (!net || i >= 4) throw e;
                go(mine);
                tell(phase("retry").put("attempt", i + 1).put("of", 4).put("net", network()));
                Thread.sleep(2000);
            }
            go(mine);
        }
        tell(phase("connected").put("ms", System.currentTimeMillis() - t).put("net", network()).put("version", v.optString("versionName")).put("size", v.optLong("size")));

        File f = new File(getCacheDir(), "update.apk");
        boolean have = f.exists() && Download.sha256(f).equals(v.getString("sha256"));
        if (!have) {
            Download.get(UPDATES + "reelzept.apk", f, v.optLong("size"), new Download.Listener() {
                @Override
                public void progress(long got, long total) throws IOException {
                    go(mine);
                    try { tell(phase("load").put("got", got).put("total", total)); } catch (org.json.JSONException e) { throw new IOException(e); }
                }

                @Override
                public void retry(int attempt, int of) throws IOException {
                    go(mine);
                    try { tell(phase("retry").put("attempt", attempt).put("of", of).put("net", network())); } catch (org.json.JSONException e) { throw new IOException(e); }
                }
            });
            go(mine);
        }
        tell(phase("check").put("size", f.length()).put("have", have));
        if (!have && !Download.sha256(f).equals(v.getString("sha256"))) {
            f.delete();
            throw new IOException("Die geladene Datei passt noch nicht zur neuen Version. GitHub braucht manchmal ein paar Minuten, versuche es dann noch einmal.");
        }
        go(mine);
        tell(phase("install"));
        PackageInstaller pi = getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(getPackageName()); // die Signatur prüft Android selbst
        int sid = pi.createSession(p);
        PackageInstaller.Session s = pi.openSession(sid);
        try {
            OutputStream o = s.openWrite("reelzept", 0, f.length());
            InputStream in = new FileInputStream(f);
            try {
                byte[] b = new byte[65536];
                int n;
                while ((n = in.read(b)) > 0) o.write(b, 0, n);
                s.fsync(o);
            } finally { in.close(); o.close(); }
            int flags = PendingIntent.FLAG_UPDATE_CURRENT | (android.os.Build.VERSION.SDK_INT >= 31 ? 1 << 25 : 0); // FLAG_MUTABLE, vom Installer verlangt
            s.commit(PendingIntent.getBroadcast(this, sid, new Intent(this, InstallReceiver.class), flags).getIntentSender());
        } finally {
            s.close();
        }
    }

    private void go(int mine) throws IOException { if (mine != updateJob) throw new IOException("abgebrochen"); }
}
