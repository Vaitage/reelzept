package de.vaitage.reelzept;

import java.io.IOException;
import java.net.URLEncoder;
import java.util.HashMap;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Bring-Anbindung nach dem Vorbild des freien Pakets bring-api. Gespeichert werden nur Zugangsschlüssel, nie das Passwort. */
final class Bring {
    interface Store {
        String get();
        void set(String json);
    }

    private final String base;
    private final Store store;

    Bring(String base, Store store) {
        this.base = base;
        this.store = store;
    }

    private static String form(String... kv) throws IOException {
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < kv.length; i += 2) {
            if (i > 0) s.append('&');
            s.append(URLEncoder.encode(kv[i], "UTF-8")).append('=').append(URLEncoder.encode(kv[i + 1], "UTF-8"));
        }
        return s.toString();
    }

    void login(String mail, String password) throws IOException, JSONException {
        Http.Reply r = Http.send("POST", base + "v2/bringauth", null, "application/x-www-form-urlencoded",
                form("email", mail, "password", password).getBytes("UTF-8"), 1 << 20);
        if (r.code == 400 || r.code == 401 || r.code == 403) throw new IOException("login");
        if (r.code != 200) throw new IOException("Bring antwortet gerade nicht (Fehler " + r.code + ").");
        JSONObject a = new JSONObject(r.text()), s = new JSONObject();
        s.put("uuid", a.getString("uuid"));
        s.put("publicUuid", a.optString("publicUuid"));
        s.put("access", a.getString("access_token"));
        s.put("refresh", a.getString("refresh_token"));
        s.put("type", a.optString("token_type", "Bearer"));
        s.put("mail", mail);
        store.set(s.toString());
    }

    private JSONObject session() throws IOException, JSONException {
        String s = store.get();
        if (s == null) throw new IOException("relogin");
        return new JSONObject(s);
    }

    private static Map<String, String> headers(JSONObject s) throws JSONException {
        Map<String, String> h = new HashMap<String, String>();
        h.put("Authorization", s.getString("type") + " " + s.getString("access"));
        h.put("X-BRING-API-KEY", "cof4Nc6D8saplXjE3h3HXqHH8m7VU2i1Gs0g85Sp");
        h.put("X-BRING-CLIENT", "android");
        h.put("X-BRING-APPLICATION", "bring");
        h.put("X-BRING-COUNTRY", "DE");
        h.put("X-BRING-USER-UUID", s.getString("uuid"));
        h.put("X-BRING-PUBLIC-USER-UUID", s.optString("publicUuid"));
        return h;
    }

    private Http.Reply request(String method, String path, String json) throws IOException, JSONException {
        JSONObject s = session();
        byte[] data = json == null ? null : json.getBytes("UTF-8");
        Http.Reply r = Http.send(method, base + path, headers(s), "application/json; charset=UTF-8", data, 4 << 20);
        if (r.code == 401) {
            refresh(s);
            r = Http.send(method, base + path, headers(session()), "application/json; charset=UTF-8", data, 4 << 20);
            if (r.code == 401) throw new IOException("relogin");
        }
        if (r.code < 200 || r.code > 299) throw new IOException("Bring hat die Anfrage abgelehnt (Fehler " + r.code + ").");
        return r;
    }

    private void refresh(JSONObject s) throws IOException, JSONException {
        Http.Reply r = Http.send("POST", base + "v2/bringauth/token", headers(s), "application/x-www-form-urlencoded",
                form("grant_type", "refresh_token", "refresh_token", s.getString("refresh")).getBytes("UTF-8"), 1 << 20);
        if (r.code == 400 || r.code == 401 || r.code == 403) {
            store.set(null);
            throw new IOException("relogin");
        }
        if (r.code != 200) throw new IOException("Bring antwortet gerade nicht (Fehler " + r.code + ").");
        JSONObject a = new JSONObject(r.text());
        s.put("access", a.getString("access_token"));
        if (a.has("refresh_token")) s.put("refresh", a.getString("refresh_token"));
        s.put("type", a.optString("token_type", "Bearer"));
        store.set(s.toString());
    }

    JSONArray lists() throws IOException, JSONException {
        return new JSONObject(request("GET", "bringusers/" + session().getString("uuid") + "/lists", null).text()).getJSONArray("lists");
    }

    void add(String list, JSONArray items) throws IOException, JSONException {
        if (!list.matches("[0-9a-fA-F-]{8,64}")) throw new IOException("Unbekannte Bring-Liste.");
        JSONArray changes = new JSONArray();
        for (int i = 0; i < items.length(); i++) {
            JSONObject it = items.getJSONObject(i), c = new JSONObject();
            c.put("accuracy", "0.0").put("altitude", "0.0").put("latitude", "0.0").put("longitude", "0.0");
            c.put("itemId", it.getString("itemId")).put("spec", it.optString("spec")).put("operation", "TO_PURCHASE");
            changes.put(c);
        }
        request("PUT", "v2/bringlists/" + list + "/items", new JSONObject().put("changes", changes).put("sender", "").toString());
    }
}
