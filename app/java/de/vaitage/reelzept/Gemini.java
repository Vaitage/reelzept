package de.vaitage.reelzept;

import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Lässt Google Gemini ein Kochvideo ansehen und anhören. Das Video wird danach bei Google wieder gelöscht. */
final class Gemini {
    interface Progress {
        void say(String text) throws IOException;
    }

    /** Der Reihe nach probiert, wenn ein Modell fehlt oder ausgelastet ist. */
    static final String[] MODELS = {"gemini-3.8-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-2.5-flash"};

    private final String base, key;
    long pause = 2000;

    Gemini(String base, String key) {
        this.base = base;
        this.key = key;
    }

    private Map<String, String> auth() {
        Map<String, String> h = new HashMap<String, String>();
        h.put("x-goog-api-key", key);
        return h;
    }

    private static String reason(Http.Reply r) {
        try {
            JSONObject e = new JSONObject(r.text()).getJSONObject("error");
            return e.optString("status") + " " + e.optString("message");
        } catch (Exception e) { return ""; }
    }

    private static IOException error(Http.Reply r) {
        String why = reason(r);
        if (r.code == 401 || r.code == 403 || why.contains("API key") || why.contains("API_KEY")) return new IOException("geminikey");
        if (r.code == 429) return new IOException("Das Gratis-Kontingent bei Google ist gerade aufgebraucht. Versuche es später noch einmal.");
        if (r.code >= 500) return new IOException("Gemini ist gerade überlastet. Versuche es in ein paar Minuten noch einmal.");
        return new IOException("Gemini hat abgelehnt (Fehler " + r.code + "). " + (why.length() > 160 ? why.substring(0, 160) : why));
    }

    void check() throws IOException {
        Http.Reply r = Http.send("GET", base + "v1beta/models?pageSize=1", auth(), null, null, 1 << 20);
        if (r.code != 200) throw error(r);
    }

    String analyse(File f, String mime, String prompt, Progress p) throws IOException, JSONException {
        p.say("Das Video geht an Gemini …");
        JSONObject file = upload(f, mime);
        String name = file.getString("name");
        try {
            for (int i = 0; "PROCESSING".equals(file.optString("state")); i++) {
                if (i > 60) throw new IOException("timeout");
                sleep();
                p.say("Gemini bereitet das Video vor …");
                Http.Reply r = Http.send("GET", base + "v1beta/" + name, auth(), null, null, 1 << 20);
                if (r.code != 200) throw error(r);
                file = new JSONObject(r.text());
            }
            if ("FAILED".equals(file.optString("state"))) throw new IOException("Gemini kann dieses Video nicht öffnen.");
            p.say("Gemini schaut und hört zu …");
            return ask(file.getString("uri"), mime, prompt, p);
        } finally {
            try { Http.send("DELETE", base + "v1beta/" + name, auth(), null, null, 1 << 20); } catch (IOException e) { /* Google löscht selbst nach 48 Stunden */ }
        }
    }

    private void sleep() throws IOException {
        try { Thread.sleep(pause); } catch (InterruptedException e) { throw new IOException("timeout"); }
    }

    private JSONObject upload(File f, String mime) throws IOException, JSONException {
        HttpURLConnection c = (HttpURLConnection) new URL(base + "upload/v1beta/files").openConnection();
        String target;
        try {
            c.setConnectTimeout(15000);
            c.setReadTimeout(30000);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setRequestProperty("x-goog-api-key", key);
            c.setRequestProperty("X-Goog-Upload-Protocol", "resumable");
            c.setRequestProperty("X-Goog-Upload-Command", "start");
            c.setRequestProperty("X-Goog-Upload-Header-Content-Length", String.valueOf(f.length()));
            c.setRequestProperty("X-Goog-Upload-Header-Content-Type", mime);
            c.setRequestProperty("Content-Type", "application/json");
            OutputStream o = c.getOutputStream();
            try { o.write("{\"file\":{\"display_name\":\"reelzept\"}}".getBytes("UTF-8")); } finally { o.close(); }
            Http.Reply r = reply(c);
            target = c.getHeaderField("X-Goog-Upload-URL");
            if (r.code != 200) throw error(r);
            if (target == null || !target.startsWith(base)) throw new IOException("Gemini nimmt gerade keine Videos an.");
        } finally { c.disconnect(); }

        c = (HttpURLConnection) new URL(target).openConnection();
        try {
            c.setConnectTimeout(15000);
            c.setReadTimeout(120000);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setFixedLengthStreamingMode(f.length());
            c.setRequestProperty("X-Goog-Upload-Offset", "0");
            c.setRequestProperty("X-Goog-Upload-Command", "upload, finalize");
            InputStream in = new FileInputStream(f);
            OutputStream o = c.getOutputStream();
            try {
                byte[] b = new byte[65536];
                int n;
                while ((n = in.read(b)) > 0) o.write(b, 0, n);
            } finally { in.close(); o.close(); }
            Http.Reply r = reply(c);
            if (r.code != 200) throw error(r);
            return new JSONObject(r.text()).getJSONObject("file");
        } finally { c.disconnect(); }
    }

    private static Http.Reply reply(HttpURLConnection c) throws IOException {
        Http.Reply r = new Http.Reply();
        r.code = c.getResponseCode();
        InputStream in = r.code >= 400 ? c.getErrorStream() : c.getInputStream();
        r.body = in == null ? new byte[0] : Http.read(in, 4 << 20);
        return r;
    }

    private String ask(String uri, String mime, String prompt, Progress p) throws IOException, JSONException {
        JSONObject media = new JSONObject().put("file_data", new JSONObject().put("mime_type", mime).put("file_uri", uri));
        JSONObject body = new JSONObject()
                .put("contents", new JSONArray().put(new JSONObject().put("role", "user").put("parts", new JSONArray().put(media).put(new JSONObject().put("text", prompt)))))
                .put("generationConfig", new JSONObject().put("responseMimeType", "application/json"));
        byte[] data = body.toString().getBytes("UTF-8");
        IOException last = null;
        for (String model : MODELS) {
            p.say("Gemini schaut und hört zu …");
            Http.Reply r = Http.send("POST", base + "v1beta/models/" + model + ":generateContent", auth(), "application/json; charset=UTF-8", data, 4 << 20, 150000);
            if (r.code == 200) {
                JSONArray c = new JSONObject(r.text()).optJSONArray("candidates");
                JSONObject content = c == null || c.length() == 0 ? null : c.getJSONObject(0).optJSONObject("content");
                JSONArray parts = content == null ? null : content.optJSONArray("parts");
                StringBuilder t = new StringBuilder();
                for (int i = 0; parts != null && i < parts.length(); i++) if (!parts.getJSONObject(i).optBoolean("thought")) t.append(parts.getJSONObject(i).optString("text"));
                if (t.length() > 0) return t.toString();
                last = new IOException("Gemini hat zu diesem Video nichts geantwortet.");
                continue;
            }
            last = error(r);
            if ("geminikey".equals(last.getMessage()) || !(r.code == 404 || r.code == 429 || r.code >= 500)) throw last;
        }
        throw last;
    }
}
